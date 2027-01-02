// Tiny kitchen sketches. Recipe text only selects drawings, never SVG data.
const ink = '#244233', milk = '#fffdf3', cream = '#ffefc9', jade = '#97c5a8'
const toast = '#db8d48', gold = '#f8cb70', rust = '#aa5032', red = '#e77854'

export function dishIcon(ingredients, title = '') {
  const has = (...names) => names.some(name => ingredients.includes(name))
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', 'dish-icon')
  svg.setAttribute('viewBox', '0 0 112 96')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  let layer = svg
  function draw(tag, attrs) {
    const node = document.createElementNS(svg.namespaceURI, tag)
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
    layer.append(node)
    return node
  }
  function place(transform, paint) {
    const parent = layer
    layer = draw('g', {transform})
    paint()
    layer = parent
  }
  const path = (d, fill, width = 1.9, stroke = ink) => draw('path', {d, fill, stroke, 'stroke-width': width})
  const line = (d, color = ink, width = 1.4) => path(d, 'none', width, color)
  const oval = (cx, cy, rx, ry, fill, width = 1.7) =>
    draw('ellipse', {cx, cy, rx, ry, fill, stroke: ink, 'stroke-width': width})
  const eggs = has('Eggs', 'Scrambled eggs', 'Scrambled eggs with cheese'), fish = has('Fish', 'Salmon', 'Lingcod')
  const fruit = has('Blueberries', 'Strawberries', 'Bananas', 'Apple', 'Pear', 'Mango', 'Kiwi', 'Tangerines')
  const chicken = has('Chicken', 'Chicken wings', 'Turkey')
  const chili = has('Chili')
  const stew = chili || /\b(?:stew|sopa|moqueca|guisad[oa]s?)\b/i.test(title)
  const tacos = /\btacos?\b/i.test(title)
  const vegetables = has('Bell peppers', 'Cabbage', 'Zucchini', 'Asparagus', 'Tomatoes', 'Carrots', 'Spinach', 'Cucumber', 'Green beans', 'Lime')
  const legumes = has('Beans', 'Pinto beans', 'Lentils', 'Chickpeas')
  const beanBowl = vegetables && legumes && !has('Corn tortillas') && !eggs && !chicken
  const shadow = () => oval(57, 80, 38, 6, '#ded8c4', 0)
  function plate() {
    path('M5 51C7 14 104 16 107 50C111 91 6 94 5 51Z', milk)
    line('M13 46C25 23 85 24 98 46M14 58C24 81 87 81 98 57', '#5b9177', 2.1)
    line('M20 61Q28 69 42 70M80 68L86 65', '#5b9177')
  }
  function cake() {
    path('M-23-2L-22 8Q-20 14-12 14C-4 19 16 16 20 10Q25 9 23-3Z', toast)
    path('M-23 0Q-26-7-17-10Q-14-15-8-14C-1-18 13-15 16-11Q25-9 23-2C27 6 10 12 3 10Q-6 13-12 9Q-21 9-23 0Z', gold)
    line('M-16-4l3-2m4 7 3 1m2-10 3 1M5-1l3-2m6 4 2-2M0 6l3-1M-15 11l1 2M8 12l-1 2', rust, 2.6)
    line('M-16 1l3 2M-4-4l3 1M8-9l4 2M11 5l3-1', milk, 2.4)
  }
  function scramble() {
    path('M-22 5Q-26-4-18-6Q-18-14-9-12Q-4-19 3-13Q11-16 13-9Q23-8 19-2Q26 3 19 8Q17 14 8 11Q3 17-4 12Q-10 15-15 10Q-23 11-22 5Z', '#ffcf4e')
    line('M-18-5q6-2 8 3m2 12q1-6 8-5M4-11Q-2-7 3-4M9 5q6 1 6-5', '#a96929', 1.9)
    line('M-13 5l2-1M-5-8l1-1M8-5l2 1', milk, 2.6)
  }
  function greens() {
    path('M-22 3Q-28-5-20-6Q-22-17-9-12Q-7-21 1-16Q11-21 11-9Q22-16 24-4Q32 3 21 6L-16 8Z', '#87bc72')
    line('M-16-6l7 6M5-11L2-3M16-4l-3 4', '#376447', 1.8)
    path('M-11-6l7-3 3 8-8 2ZM7-4l9-2 1 7-8 1Z', red, 1.4)
  }
  function zucchini() {
    for (const x of [-21,-8,5,18]) place('translate(' + x + ' 0) rotate(40)', () => {
      oval(0,0,8,14,'#54915d',1.5)
      oval(1,-2,6,12,'#d3e69c',1.2)
      line('M1-9v2M3-4v3M0 1v3','#8da74e',1.8)
    })
  }
  function citrus() {
    path('M-14-4H14C12 15-13 14-14-4Z', has('Lime') ? '#85b25e' : gold)
    path('M-10-2H10Q1 14-10-2Z', has('Lime') ? '#d9ec98' : cream, 1.5, milk)
    line('M-5 4L0-2L5 4', milk, 1.8)
  }
  function taco() {
    path('M-33 8C-36-25 25-34 34 6Z', toast)
    place('translate(0 -3) scale(1.14)', greens)
    path('M-34 9C-31-13 20-20 34 7Q36 15 27 16L-24 18Q-35 17-34 9Z', gold)
    line('M-25 6l4-2M-13 11l2 1M0-2l4 1M11 8l3-1M22 3l2 2', rust, 2.8)
    line('M-19 3q9-5 15-5M-5 11l4-1', cream, 2.4)
  }
  function bagel(spread) {
    oval(0,4,27,19,toast)
    oval(0,-2,27,18,gold)
    if (spread) {
      path('M-22-2C-23-16 1-20 12-14Q27-10 21 3C15 17-25 15-22-2Z', milk, 1.5)
      line('M-17-2q2-7 11-8M16-6Q19 4 7 6', '#ccb98e', 2)
    } else line('M-19-5l3-2M-10-12l3 1M2-14l1 2M12-10l3 1M21-3l-1 2M15 6l-3 1M-9 6l3 1M-17 1l-2 2', milk, 2.6)
    oval(0,-3,7,4,rust)
  }
  function topping() {
    if (has('Eggs') && /shakshuka|gallo pinto|guisadas/i.test(title)) {
      path('M-22 1C-25-9-13-15-6-12Q6-17 14-9C28-6 24 10 10 11C-2 17-21 13-22 1Z',milk)
      oval(2,-1,9,8,'#ffb332')
      return line('M-2-4l2-2',cream,2.6)
    }
    if (eggs) return scramble()
    if (has('Shrimp')) {
      for (const pose of ['translate(-18 1) rotate(25)','translate(5 -6) rotate(112)','translate(18 9) rotate(-30)']) {
        place(pose, () => {
          path('M4 7Q11 2 16 6L13 10L15 14Q6 16 4 7Z',red,1.5)
          path('M10-7C7-20-16-13-12 1Q-9 13 5 10L6 6Q-6 3 0-3Q12 2 10-7Z','#f99677')
          line('M-6-10l4 6M-10-2l6 1M-6 6l3-3',cream,2.2)
        })
      }
    } else if (has('Tofu')) {
      for (const pose of ['translate(-17 0)','translate(3 -7)','translate(15 6)','translate(-4 9)']) place(pose, () => {
        path('M-10-5L0-10L10-6V4L0 10L-10 6Z',toast)
        path('M-10-5L0-10L10-6L0-1Z',cream,1.4)
        line('M0-1V9')
      })
    } else if (chili || (legumes && !(chicken && vegetables))) {
      for (const pose of ['translate(-15 -6) rotate(-30)', 'translate(1 -8) rotate(17)', 'translate(15 -1) rotate(70)', 'translate(-19 7)', 'translate(-3 5) rotate(-13)', 'translate(11 11) rotate(-8)']) {
        place(pose, () => {
          path('M-7 0C-6-7 6-6 7 0Q7 6 2 4Q0 2-3 4Q-8 5-7 0Z', chili ? '#973e32' : has('Chickpeas') ? gold : '#b65741', 1.5)
          line('M-3-1Q-2-3 1-2', '#ffc8a4')
        })
      }
    } else if (fish) {
      path('M-30-7Q-21-17 0-13L31-5L29 5Q25 11 17 12L-26 9Z', '#678677')
      path('M-30-7Q-21-17 0-13L31-5Q22 7 15 6L-26 3Z', has('Salmon') ? '#ee8963' : '#f5c883')
      line('M-16-11q8 5 4 12M-4-11q8 6 4 13M9-9q8 6 3 12', milk, 2.8)
      line('M-21-7l2 5M4-6l2 5M19-4l-1 4', rust)
    } else if (has('Bacon', 'Ham', 'Turkey ham')) {
      for (const y of [-11, 2]) place('translate(0 ' + y + ')', () => {
        path('M-23 2Q-14-3-5 1T22 0L24 10Q5 14-4 11T-22 13Z', red)
        line('M-19 6Q-13 2-4 6T19 5', cream, 2.8)
      })
    } else {
      for (const x of [-20, -8, 4, 16]) place('translate(' + x + ' 0)', () => {
        path('M-4 13L-9 8Q-5-11 3-14Q11-14 10-7Q2 0 3 12Z', chicken ? '#f4ba75' : '#c88557', 1.6)
        line('M-4 7L1-4', cream, 2.4)
        line('M0-9l4 2M-4-3l3 2', rust, 2)
      })
    }
  }
  function berries() {
    if (has('Tangerines')) {
      for (const pose of ['translate(35 34) rotate(20)','translate(62 27) rotate(-26)','translate(70 40) rotate(15)']) place(pose, () => {
        path('M-14 0Q0 4 14 0Q10 18-3 13Q-11 11-14 0Z','#fead55',1.4)
        line('M-4 3L-7 9M1 4V11M5 4L8 8',cream,1.8)
      })
    }
    if (has('Strawberries')) {
      path('M43 21C39 4 70 6 65 23Q54 47 43 21Z', '#eb6554')
      path('M43 10L51 12L52 5L57 11L64 9L58 15L59 19L53 16L47 19L49 14Z', '#58975e', 1.5)
      line('M48 21l1 1M55 24l0 1M60 20l-1 1M52 28l1 1', cream, 2)
    }
    if (has('Blueberries')) {
      for (const [x,y] of [[34,27], [25,36], [42,39], [71,32]]) {
        oval(x,y,7,7,'#7082ae')
        line('M' + (x-3) + ' ' + (y-2) + 'l2 2 2-3m-2 2 2 2', '#293d56', 2)
      }
    }
    if (has('Bananas', 'Mango', 'Apple', 'Kiwi', 'Pear')) {
      for (const x of [61, 70, 79]) place('translate(' + x + ' 32) rotate(-32)', () => {
        oval(0,0,7,10,has('Kiwi') ? '#bbd581' : has('Mango') ? gold : cream)
        line('M-2 0l2-2 2 3', '#b07b43', 2)
      })
    }
  }
  shadow()
  if (has('Bagels and cream cheese', 'Bagels')) {
    plate()
    place('translate(41 34) rotate(-17)', () => bagel(false))
    place('translate(68 52) rotate(9)', () => bagel(true))
  } else if (tacos) {
    plate()
    place('translate(51 31) rotate(-11)', taco)
    place('translate(64 53) rotate(-6)', taco)
    place('translate(25 59) rotate(26)', citrus)
  } else if (/\b(?:pupusas?|arepas?)\b/i.test(title)) {
    plate()
    place('translate(72 34) rotate(18)', greens)
    place('translate(40 36) rotate(-15)', cake)
    place('translate(59 56) rotate(8) scale(1.14)', cake)
  } else if (!beanBowl && !stew && (vegetables || has('Tofu','Shrimp','Chickpeas','Lentils','Corn tortillas'))) {
    plate()
    if (/tostada/i.test(title)) oval(55,48,43,24,gold)
    place('translate(50 33) rotate(-12) scale(1.28)', has('Zucchini') ? zucchini : greens)
    place('translate(51 52) rotate(8) scale(1.08)', topping)
    if (has('Lime', 'Lemon') && !has('Avocado')) place('translate(86 42) rotate(-38)', citrus)
    line('M17 45l3-2M24 37l2 1M82 62l3-2', rust, 2.2)
  } else if (has('Seaweed')) {
    plate()
    for (const pose of ['translate(54 26)', 'translate(34 48) rotate(-12)', 'translate(76 49) rotate(10)']) {
      place(pose, () => {
        path('M-17 0L-16 16C-15 29 16 29 17 15V0Z', '#356851')
        oval(0,0,17,11,milk,2.7)
        oval(0,0,8,5,fish ? red : gold)
        line('M-12 9l1 6M-7 14v5', jade, 2)
        line('M-12-3l2-1M5 7l4-1M6-7l2 1')
      })
    }
  } else if (has('Rice') && has('Yogurt') && !chicken && !fish && !has('Beans')) {
    plate()
    place('translate(37 34) rotate(-14)', cake)
    path('M59 26L64 44Q81 55 97 43L101 26Z', jade)
    oval(80,26,21,10,milk)
    line('M66 27Q69 21 80 22T91 27Q85 31 78 28', '#b3aa90', 1.9)
    place('translate(53 54) rotate(10)', cake)
    line('M22 57l2 1M83 57l-2 2M87 52l1 1', rust, 2.5)
  } else if (has('Bread')) {
    plate()
    place('translate(56 45) rotate(-13)', () => {
      path('M-28 21V-10C-42-23-24-35-5-31Q13-34 26-27Q40-21 28-9V23Q25 30 18 29H-21Q-28 28-28 21Z', toast)
      path('M-23 17V-13C-38-25-15-29-4-26Q24-30 28-18L23-11V17Q22 21 18 21L-19 20Z', gold, 1.3, rust)
      if (has('Yogurt', 'Cottage cheese') && !eggs) {
        path('M-17 13Q-22 7-17 2Q-21-7-15-12C-11-24 9-15 15-17Q23-15 17-6C26 9 13 18 4 13Q-12 17-17 13Z', milk, 1.5)
        line('M-12 4Q-18-9 3-10Q19-8 10 3Q5 8-4 4', '#ceaf79', 2)
      } else topping()
      line('M-21-17l3-2M9 24l3 0M-14 24l2 0', rust, 2)
    })
    if (fruit) place('translate(19 8) scale(.8)', berries)
  } else {
    const sweet = !beanBowl && (fruit || has('Yogurt', 'Cottage cheese') && !fish && !chicken)
    if (sweet) path('M76 38L94 9Q99 3 102 10L83 41Z', '#c59969')
    if (stew) {
      path('M20 40Q-4 29 6 49L21 56M92 40Q116 29 106 49L91 56', rust)
      line('M40 22C47 16 35 14 41 7M55 18C60 13 50 11 57 4M70 22Q74 18 70 12', '#729381', 2)
    }
    path('M40 72L42 79Q57 85 71 79L72 72Z', milk)
    path('M12 38Q17 78 55 77Q94 78 100 38Z', stew ? red : sweet ? '#9bb8cb' : jade)
    line('M18 50C34 66 78 67 94 50', milk, 3)
    line('M29 62Q33 67 40 69', ink, 1.5)
    oval(56,38,44,16,milk)
    if (sweet) {
      line('M22 37C30 24 81 26 86 38Q77 48 52 43', '#bfb6a1', 2)
      berries()
    } else {
      if (stew) oval(56,38,39,13,'#db6c44',1.3)
      if (!stew || chili && has('Rice')) {
        path('M17 39Q14 33 21 30Q18 24 29 24Q32 16 41 20Q48 14 56 19Q73 14 78 26Q93 22 94 37Q86 50 57 49Q28 50 17 39Z', milk, 1.5)
        line('M22 35l3-2M32 29l3 2M29 40l3 1M65 44l4-1M82 39l4-2M50 44l3 1', '#9b8760', 2.1)
      }
      if (beanBowl) place('translate(53 27) rotate(-10)', greens)
      place(beanBowl ? 'translate(56 36) scale(.9)' : 'translate(56 31) rotate(-10)', topping)
    }
  }
  if (has('Avocado') && !tacos) {
    for (const y of [0,7,14]) place('translate(73 ' + (35+y) + ') rotate(-26)', () => {
      path('M-16-4Q-2 7 16-4C12 9-10 16-16-4Z','#9bb956',1.5)
      line('M-11-2Q-2 4 10 0','#eceda1',3)
    })
  }
  return svg
}
