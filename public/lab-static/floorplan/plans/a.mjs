export default {
  "id": "a",
  "measured": true,
  "ceiling": 2400,
  "outerThickness": 200,
  "innerThickness": 120,
  "outer": [[0, 0], [11400, 0], [11400, 8800], [4200, 8800], [4200, 6500], [0, 6500]],
  "inner": [
    { "id": "w1", "a": [100, 3000], "b": [11300, 3000] },
    { "id": "w2", "a": [4300, 3000], "b": [4300, 6400] },
    { "id": "w3", "a": [8000, 3000], "b": [8900, 8700] },
    { "id": "w4", "a": [3300, 100], "b": [3300, 3000] },
    { "id": "w5", "a": [7600, 100], "b": [7600, 3000] }
  ],
  "openings": [
    { "id": "d1", "kind": "door", "wall": "o0", "from": 5000, "width": 1000 },
    { "id": "d2", "kind": "door", "wall": "w4", "from": 1100, "width": 800 },
    { "id": "d3", "kind": "door", "wall": "w1", "from": 5300, "width": 1100 },
    { "id": "d4", "kind": "door", "wall": "w5", "from": 1400, "width": 900 },
    { "id": "d5", "kind": "door", "wall": "w1", "from": 9200, "width": 850 },
    { "id": "d6", "kind": "door", "wall": "w2", "from": 1100, "width": 900 },
    { "id": "win1", "kind": "window", "wall": "o5", "from": 1200, "width": 1400 },
    { "id": "win2", "kind": "window", "wall": "o2", "from": 4200, "width": 2000 },
    { "id": "win3", "kind": "window", "wall": "o1", "from": 5200, "width": 1300 },
    { "id": "win4", "kind": "window", "wall": "o1", "from": 900, "width": 1100 },
    { "id": "win5", "kind": "window", "wall": "o4", "from": 1600, "width": 1100 }
  ],
  "furniture": [
    { "id": "bath", "label": "욕조", "x": 200, "y": 200, "w": 1600, "d": 750 },
    { "id": "washer", "label": "세탁기", "x": 2540, "y": 2240, "w": 700, "d": 700 },
    { "id": "shoes", "label": "신발장", "x": 3360, "y": 2540, "w": 1300, "d": 400 },
    { "id": "counter", "label": "조리대", "x": 8300, "y": 200, "w": 2900, "d": 600 },
    { "id": "fridge", "label": "냉장고", "x": 10400, "y": 2190, "w": 800, "d": 750 },
    { "id": "table", "label": "식탁", "x": 6000, "y": 5000, "w": 1600, "d": 900 },
    { "id": "sofa", "label": "소파", "x": 4400, "y": 6600, "w": 850, "d": 1800 },
    { "id": "bed", "label": "침대", "x": 200, "y": 4400, "w": 2000, "d": 1500 },
    { "id": "wardrobe", "label": "옷장", "x": 1800, "y": 3060, "w": 1800, "d": 600 },
    { "id": "desk", "label": "책상", "x": 10450, "y": 5100, "w": 750, "d": 1600 },
    { "id": "shelf", "label": "책장", "x": 9400, "y": 8200, "w": 1500, "d": 400 }
  ],
  "rooms": [
    { "id": "bathroom", "label": "욕실", "at": [1500, 1700] },
    { "id": "hall", "label": "현관", "at": [6000, 2350] },
    { "id": "kitchen", "label": "부엌", "at": [9300, 1700] },
    { "id": "living", "label": "거실", "at": [6500, 7300] },
    { "id": "study", "label": "서재", "at": [9700, 6900] },
    { "id": "bedroom", "label": "침실", "at": [2900, 5200] }
  ],
  "start": [5600, 1400],
  "dims": [
    { "axis": "x", "from": "outer.0", "to": "outer.1", "side": "bottom" },
    { "axis": "y", "from": "outer.0", "to": "outer.3", "side": "left" }
  ]
};
