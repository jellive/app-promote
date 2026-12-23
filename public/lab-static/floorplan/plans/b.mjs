export default {
  "id": "b",
  "measured": true,
  "ceiling": 2600,
  "outerThickness": 240,
  "innerThickness": 140,
  "outer": [[0, 0], [8600, 0], [8600, 1800], [14200, 1800], [14200, 7600], [0, 7600]],
  "inner": [
    { "id": "w1", "a": [120, 4200], "b": [14080, 4200] },
    { "id": "w2", "a": [3000, 120], "b": [3900, 4200] },
    { "id": "w3", "a": [8480, 1920], "b": [8480, 4200] },
    { "id": "w4", "a": [4700, 4200], "b": [4700, 7480] },
    { "id": "w5", "a": [9700, 4200], "b": [8900, 7480] },
    { "id": "w6", "a": [11600, 1920], "b": [11600, 4200] }
  ],
  "openings": [
    { "id": "d1", "kind": "door", "wall": "o0", "from": 5200, "width": 1000 },
    { "id": "d2", "kind": "door", "wall": "w1", "from": 1180, "width": 850 },
    { "id": "d3", "kind": "door", "wall": "w1", "from": 5780, "width": 1100 },
    { "id": "d4", "kind": "door", "wall": "w3", "from": 780, "width": 800 },
    { "id": "d5", "kind": "door", "wall": "w1", "from": 10080, "width": 900 },
    { "id": "d6", "kind": "door", "wall": "w4", "from": 1100, "width": 900 },
    { "id": "d7", "kind": "door", "wall": "w1", "from": 12380, "width": 800 },
    { "id": "win1", "kind": "window", "wall": "o5", "from": 1000, "width": 1400 },
    { "id": "win2", "kind": "window", "wall": "o5", "from": 4800, "width": 1300 },
    { "id": "win3", "kind": "window", "wall": "o4", "from": 6000, "width": 2300 },
    { "id": "win4", "kind": "window", "wall": "o4", "from": 1300, "width": 1500 },
    { "id": "win5", "kind": "window", "wall": "o3", "from": 900, "width": 700 }
  ],
  "furniture": [
    { "id": "bed", "label": "침대", "x": 240, "y": 5200, "w": 2000, "d": 1600 },
    { "id": "wardrobe", "label": "옷장", "x": 2400, "y": 6760, "w": 2230, "d": 600 },
    { "id": "desk", "label": "책상", "x": 240, "y": 240, "w": 1400, "d": 650 },
    { "id": "shelf", "label": "책장", "x": 2350, "y": 3730, "w": 1200, "d": 400 },
    { "id": "shoes", "label": "신발장", "x": 6960, "y": 240, "w": 1400, "d": 400 },
    { "id": "rack", "label": "선반", "x": 8550, "y": 2040, "w": 1500, "d": 450 },
    { "id": "bath", "label": "욕조", "x": 11670, "y": 2040, "w": 1600, "d": 750 },
    { "id": "sofa", "label": "소파", "x": 5600, "y": 5600, "w": 2200, "d": 900 },
    { "id": "tv", "label": "TV장", "x": 4770, "y": 6910, "w": 1000, "d": 450 },
    { "id": "counter", "label": "조리대", "x": 10900, "y": 6740, "w": 3060, "d": 620 },
    { "id": "fridge", "label": "냉장고", "x": 13110, "y": 5640, "w": 850, "d": 800 },
    { "id": "table", "label": "식탁", "x": 10600, "y": 5200, "w": 1400, "d": 900 }
  ],
  "rooms": [
    { "id": "small", "label": "작은방", "at": [2000, 2300] },
    { "id": "hall", "label": "현관", "at": [5200, 2600] },
    { "id": "storage", "label": "창고", "at": [10400, 3200] },
    { "id": "bathroom", "label": "욕실", "at": [12900, 3350] },
    { "id": "bedroom", "label": "침실", "at": [3300, 5700] },
    { "id": "living", "label": "거실", "at": [8200, 5000] },
    { "id": "kitchen", "label": "부엌", "at": [12500, 5600] }
  ],
  "start": [6600, 1800],
  "dims": [
    { "axis": "x", "from": "outer.0", "to": "outer.3", "side": "bottom" },
    { "axis": "y", "from": "outer.0", "to": "outer.5", "side": "left" }
  ]
};
