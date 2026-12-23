export default {
  "id": "c",
  "measured": true,
  "ceiling": 2400,
  "outerThickness": 180,
  "innerThickness": 100,
  "outer": [[0, 0], [10600, 0], [10600, 9800], [6100, 9800], [6100, 7200], [3600, 7200], [3600, 9000], [0, 9000]],
  "inner": [
    { "id": "w1", "a": [90, 3400], "b": [10510, 3400] },
    { "id": "w2", "a": [3510, 3400], "b": [3510, 7110] },
    { "id": "w3", "a": [7000, 3400], "b": [6190, 7110] },
    { "id": "w4", "a": [90, 6000], "b": [3510, 6000] },
    { "id": "w5", "a": [4100, 90], "b": [4100, 3400] },
    { "id": "w6", "a": [7000, 90], "b": [8200, 3400] }
  ],
  "openings": [
    { "id": "d1", "kind": "door", "wall": "o0", "from": 4900, "width": 1000 },
    { "id": "d2", "kind": "door", "wall": "w5", "from": 1310, "width": 900 },
    { "id": "d3", "kind": "door", "wall": "w1", "from": 4910, "width": 1100 },
    { "id": "d4", "kind": "door", "wall": "w2", "from": 800, "width": 850 },
    { "id": "d5", "kind": "door", "wall": "w4", "from": 1810, "width": 800 },
    { "id": "d6", "kind": "door", "wall": "w1", "from": 7060, "width": 800 },
    { "id": "d7", "kind": "door", "wall": "w1", "from": 9010, "width": 750 },
    { "id": "win1", "kind": "window", "wall": "o7", "from": 800, "width": 1200 },
    { "id": "win2", "kind": "window", "wall": "o7", "from": 6600, "width": 1400 },
    { "id": "win3", "kind": "window", "wall": "o4", "from": 500, "width": 1500 },
    { "id": "win4", "kind": "window", "wall": "o1", "from": 6000, "width": 1800 },
    { "id": "win5", "kind": "window", "wall": "o1", "from": 1300, "width": 700 }
  ],
  "furniture": [
    { "id": "counter", "label": "조리대", "x": 180, "y": 180, "w": 2600, "d": 600 },
    { "id": "table", "label": "식탁", "x": 1300, "y": 1700, "w": 1400, "d": 850 },
    { "id": "fridge", "label": "냉장고", "x": 180, "y": 2550, "w": 750, "d": 800 },
    { "id": "shoes", "label": "신발장", "x": 4150, "y": 2950, "w": 800, "d": 400 },
    { "id": "bath", "label": "욕조", "x": 8820, "y": 180, "w": 1600, "d": 750 },
    { "id": "sofa", "label": "소파", "x": 4400, "y": 5300, "w": 1700, "d": 850 },
    { "id": "bench", "label": "작업대", "x": 180, "y": 3450, "w": 1600, "d": 700 },
    { "id": "desk", "label": "책상", "x": 180, "y": 8170, "w": 1500, "d": 650 },
    { "id": "shelf", "label": "책장", "x": 1920, "y": 8420, "w": 1500, "d": 400 },
    { "id": "bed", "label": "침대", "x": 8420, "y": 6800, "w": 2000, "d": 1700 },
    { "id": "wardrobe", "label": "옷장", "x": 6280, "y": 9020, "w": 1800, "d": 600 }
  ],
  "rooms": [
    { "id": "kitchen", "label": "부엌", "at": [3250, 1150] },
    { "id": "hall", "label": "현관", "at": [6300, 2300] },
    { "id": "bathroom", "label": "욕실", "at": [9300, 2100] },
    { "id": "living", "label": "거실", "at": [4300, 4300] },
    { "id": "workroom", "label": "작업실", "at": [1500, 5000] },
    { "id": "study", "label": "서재", "at": [1200, 7300] },
    { "id": "bedroom", "label": "침실", "at": [8200, 5300] }
  ],
  "start": [5600, 1500],
  "dims": [
    { "axis": "x", "from": "outer.0", "to": "outer.1", "side": "bottom" },
    { "axis": "y", "from": "outer.0", "to": "outer.3", "side": "left" }
  ]
};
