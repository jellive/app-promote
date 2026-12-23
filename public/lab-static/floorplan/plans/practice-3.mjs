export default {
  "id": "practice-3",
  "measured": true,
  "ceiling": 2500,
  "outerThickness": 220,
  "innerThickness": 130,
  "outer": [[0, 0], [12800, 0], [12800, 6100], [9700, 6100], [9700, 9600], [3400, 9600], [3400, 8200], [0, 8200]],
  "inner": [
    { "id": "w1", "a": [110, 3700], "b": [12690, 3700] },
    { "id": "w2", "a": [3900, 110], "b": [3900, 3700] },
    { "id": "w3", "a": [7900, 110], "b": [8800, 3700] },
    { "id": "w4", "a": [4900, 3700], "b": [4900, 9490] },
    { "id": "w5", "a": [110, 5200], "b": [4900, 6400] },
    { "id": "w6", "a": [10600, 3700], "b": [10600, 5990] }
  ],
  "openings": [
    { "id": "d1", "kind": "door", "wall": "o0", "from": 5500, "width": 1000 },
    { "id": "d2", "kind": "door", "wall": "w2", "from": 1350, "width": 800 },
    { "id": "d3", "kind": "door", "wall": "w1", "from": 5590, "width": 1100 },
    { "id": "d4", "kind": "door", "wall": "w1", "from": 9040, "width": 900 },
    { "id": "d5", "kind": "door", "wall": "w6", "from": 900, "width": 850 },
    { "id": "d6", "kind": "door", "wall": "w4", "from": 600, "width": 800 },
    { "id": "d7", "kind": "door", "wall": "w4", "from": 3600, "width": 900 },
    { "id": "win1", "kind": "window", "wall": "o7", "from": 600, "width": 1100 },
    { "id": "win2", "kind": "window", "wall": "o7", "from": 5600, "width": 1300 },
    { "id": "win3", "kind": "window", "wall": "o4", "from": 800, "width": 2300 },
    { "id": "win4", "kind": "window", "wall": "o1", "from": 1200, "width": 1300 },
    { "id": "win5", "kind": "window", "wall": "o2", "from": 600, "width": 1000 }
  ],
  "furniture": [
    { "id": "desk", "label": "책상", "x": 2100, "y": 220, "w": 1500, "d": 650 },
    { "id": "daybed", "label": "작은 침대", "x": 220, "y": 2685, "w": 2000, "d": 950 },
    { "id": "shoes", "label": "신발장", "x": 3965, "y": 220, "w": 1000, "d": 400 },
    { "id": "counter", "label": "조리대", "x": 9700, "y": 220, "w": 2880, "d": 620 },
    { "id": "fridge", "label": "냉장고", "x": 11780, "y": 2785, "w": 800, "d": 850 },
    { "id": "table", "label": "식탁", "x": 9500, "y": 1500, "w": 1500, "d": 900 },
    { "id": "sofa", "label": "소파", "x": 5600, "y": 5900, "w": 2400, "d": 950 },
    { "id": "tv", "label": "TV장", "x": 4965, "y": 8930, "w": 1500, "d": 450 },
    { "id": "shelf", "label": "책장", "x": 11080, "y": 3765, "w": 1500, "d": 400 },
    { "id": "bench", "label": "작업대", "x": 220, "y": 3765, "w": 1700, "d": 700 },
    { "id": "bed", "label": "침대", "x": 1000, "y": 6080, "w": 1500, "d": 1900 },
    { "id": "wardrobe", "label": "옷장", "x": 3620, "y": 8780, "w": 900, "d": 600 }
  ],
  "rooms": [
    { "id": "small", "label": "작은방", "at": [2300, 1900] },
    { "id": "hall", "label": "현관", "at": [6900, 2300] },
    { "id": "kitchen", "label": "부엌", "at": [11700, 1500] },
    { "id": "living", "label": "거실", "at": [8000, 7700] },
    { "id": "study", "label": "서재", "at": [11400, 4700] },
    { "id": "workroom", "label": "작업실", "at": [3200, 4700] },
    { "id": "bedroom", "label": "침실", "at": [3500, 7300] }
  ],
  "start": [5900, 1500],
  "dims": [
    { "axis": "x", "from": "outer.0", "to": "outer.1", "side": "bottom" },
    { "axis": "y", "from": "outer.0", "to": "outer.5", "side": "left" }
  ]
};
