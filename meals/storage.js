// One document per existing owner. The website carries no private starter data.
// The Lunch Map Firebase app name lets returning visitors reuse their sign-in.
import { initializeApp, getAuth, GoogleAuthProvider, signInWithPopup,
  signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut,
  initializeFirestore, disableNetwork, doc, getDocFromServer, onSnapshot, runTransaction, serverTimestamp } from './firebase.js'

const config = {
  apiKey: "AIzaSyDe6NoEXexvF3KNKKZwLqPPDDOI6upNKiE",
  authDomain: "paternity-planner.firebaseapp.com",
  projectId: "paternity-planner",
  appId: "1:730313869486:web:0b80b221f20410033f853f",
}
const app = initializeApp(config, 'lunch-map')
const auth = getAuth(app)
const db = initializeFirestore(app, { experimentalForceLongPolling: true })
const statuses = new Set(['yes', 'no', 'maybe', 'pause', 'unknown'])
const maxBytes = 750000
let currentNames, ref, userId, revision, stop, onChange, inFlight
const byId = id => document.getElementById(id)
const labelSync = text => {
  const label = byId('storage-label')
  if (!label) return
  label.textContent = text
  label.classList.toggle('pending', text !== 'Synced')
  label.classList.toggle('failed', ['Not saved','Offline'].includes(text))
}
const login = byId('login')
const google = byId('google')
const message = byId('login-message')
const notebook = document.querySelector('.notebook')

function explain(error) {
  if (error?.code === 'auth/popup-blocked') return 'Allow pop-ups for this page, then try signing in again.'
  if (error?.code === 'auth/popup-closed-by-user') return 'Sign-in was closed. Try again when you’re ready.'
  return 'Couldn’t connect to Google. Check your connection and try again.'
}

function removePrivateView() {
  stop?.()
  document.body.replaceChildren()
  location.reload()
}

google.addEventListener('click', async () => {
  google.disabled = true
  message.textContent = 'Opening Google…'
  try {
    const provider = new GoogleAuthProvider()
    try { await signInWithPopup(auth, provider) }
    catch (error) {
      if (error.code !== 'auth/popup-blocked') throw error
      await signInWithRedirect(auth, provider)
    }
  } catch (error) {
    message.textContent = explain(error)
    google.disabled = false
  }
})

byId('signout').addEventListener('click', async () => {
  if (!confirm('Sign out of Family Meals and the lunch map on this browser?')) return
  try { await signOut(auth) }
  catch { labelSync('Couldn’t sign out. Try again.') }
})

function account() {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(auth, user => {
      if (!user) {
        login.hidden = false
        google.hidden = false
        google.disabled = false
        message.textContent = ''
        return
      }
      unsubscribe()
      resolve(user)
    }, reject)
    getRedirectResult(auth).catch(error => {
      message.textContent = explain(error)
      google.disabled = false
    })
  })
}

export async function load() {
  const user = await account()
  if (!userId) {
    userId = user.uid
    onAuthStateChanged(auth, current => {
      if (current?.uid !== userId) removePrivateView()
    })
  }
  login.hidden = true
  notebook.hidden = false
  byId('signout').hidden = false
  ref = doc(db, 'family_meals', user.uid)
  labelSync('Connecting…')
  let snapshot
  try { snapshot = await getDocFromServer(ref) }
  catch {
    labelSync('Offline')
    throw Error('Couldn’t load your shared list. Check your connection and try again.')
  }
  if (!snapshot.exists()) {
    labelSync('No list connected')
    throw Error('This account has no family list. Sign out and use the Google account you use for Seasons.')
  }
  const record = snapshot.data()
  const data = validate(record)
  currentNames = data.people
  revision = record.revision
  labelSync('Synced')
  return data
}

function receive(snapshot) {
  if (snapshot.metadata.hasPendingWrites) return
  if (snapshot.metadata.fromCache) { labelSync('Reconnecting…'); return }
  if (!snapshot.exists()) { removePrivateView(); return }
  const incoming = snapshot.data()
  if (incoming.revision > revision) {
    const rows = validate(incoming)
    revision = incoming.revision
    // Local writes sometimes reach the listener before the transaction
    // resolves. Never treat that echo as a conflicting edit from a phone.
    if (inFlight?.revision === revision && JSON.stringify(inFlight.data) === JSON.stringify(rows)) return
    onChange?.(rows)
  }
  labelSync('Synced')
}

export function subscribe(callback) {
  onChange = callback
  stop?.()
  stop = onSnapshot(ref, {includeMetadataChanges:true}, receive, () => {
    labelSync('Sync paused. Reload this page.')
  })
}

export async function save(data) {
  const value = validate(data)
  const keepGroceries = data.groceries === undefined
  const full = Error('The list is full. Export it before removing items.')
  if (!navigator.onLine) throw Error('Reconnect to save your changes.')
  const expected = revision
  const conflict = Error('This list changed on another device. Check the latest list and edit again.')
  conflict.conflict = true
  inFlight = {revision:expected + 1, data:value}
  labelSync('Syncing…')
  try {
    const changed = await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref)
      const record = snapshot.data()
      if (record?.revision !== expected) return snapshot
      // A food-only edit must never clear a shopping list. Only [] clears it.
      if (keepGroceries) value.groceries = validateGroceries(record.groceries)
      if (backupBlob(value).size > maxBytes) throw full
      transaction.update(ref, {
        ...value, revision: expected + 1, updatedAt: serverTimestamp()
      })
      return null
    })
    if (changed) {
      receive(changed)
      throw conflict
    }
    revision = Math.max(expected+1, revision)
    labelSync('Synced')
  } catch (error) {
    if (error.conflict) throw error
    labelSync('Not saved')
    if (error === full) throw error
    throw Error('Check your connection and try again.')
  } finally {
    inFlight = null
  }
}

// Suspend the outstanding long poll as a tab navigates away. A page restored
// from the back-forward cache must re-check the active account before display.
window.addEventListener('pagehide', () => {
  notebook.hidden = true
  stop?.()
  disableNetwork(db).catch(() => {})
})
window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })

function check(test) {
  if (!test) throw Error('That file is not a complete Family Meals backup. Choose a different file.')
}
function label(value, length, empty = false) {
  check(typeof value === 'string' && value.length <= length && (empty || value.trim()))
  return value.trim()
}
// Foods and groceries have separate namespaces. Either list can contain an
// item called "Rice", even if the other list already has the same name or ID.
function validateItems(items, limit, details) {
  check(Array.isArray(items) && items.length <= limit)
  const ids = new Set(), names = new Set()
  return items.map(item => {
    const id = label(item?.id, 80), name = label(item.name, 120)
    const key = name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
    check(/^[a-z0-9_-]+$/i.test(id) && !ids.has(id) && !names.has(key))
    ids.add(id)
    names.add(key)
    return {id, name, ...details(item)}
  })
}
function validateGroceries(items = []) {
  return validateItems(items, 500, item => {
    check(typeof item.done === 'boolean')
    return {done: item.done}
  })
}
function validate(data) {
  check(Array.isArray(data?.people) && data.people.length === 4)
  const people = data.people.map(name => label(name, 32))
  const foods = validateItems(data.foods, 2000, food => {
    check(typeof food.starred === 'boolean' && Array.isArray(food.cells) && food.cells.length === 4)
    const cells = food.cells.map(cell => {
      check(statuses.has(cell?.status) && [true, false, null].includes(cell.tried))
      return {status: cell.status, tried: cell.tried, note: label(cell.note, 600, true)}
    })
    return {starred: food.starred, cells}
  })
  return {people, foods, groceries: validateGroceries(data.groceries)}
}

export async function restore(file) {
  if (!file || file.size > maxBytes) throw Error('Choose a Family Meals backup under 750 KB.')
  try {
    const document = JSON.parse(await file.text())
    check(document?.version === 1 || document?.version === undefined)
    const data = validate(document)
    check(data.people.every((name,i) => name === currentNames[i]))
    // Old backups have no shopping list. Keep that distinct from an empty one.
    if (document.groceries === undefined) delete data.groceries
    return data
  } catch {
    throw Error('Couldn’t open that backup. Choose a backup for the same four people, in the same order.')
  }
}
function backupBlob(value) {
  return new Blob([JSON.stringify({version:1, ...value})], {type:'application/json'})
}
export function backup(data) {
  const blob = backupBlob(validate(data))
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'Family Meals ' + new Date().toISOString().slice(0,10) + '.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
