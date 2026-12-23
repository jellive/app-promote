export default {
  "id": "practice",
  "ceiling": 2400,
  "outerThickness": 200,
  "innerThickness": 120,
  "outer": [[0, 0], [9000, 0], [9000, 4800], [5200, 4800], [5200, 7400], [0, 7400]],
  "inner": [
    { "id": "w1", "a": [100, 2300], "b": [8900, 2300] },
    { "id": "w2", "a": [3800, 2300], "b": [2300, 7300] }
  ],
  "openings": [
    { "id": "d1", "kind": "door", "wall": "o0", "from": 4300, "width": 1000 },
    { "id": "d2", "kind": "door", "wall": "w1", "from": 1400, "width": 900 },
    { "id": "d3", "kind": "door", "wall": "w1", "from": 5500, "width": 1000 },
    { "id": "win1", "kind": "window", "wall": "o4", "from": 600, "width": 1600 },
    { "id": "win2", "kind": "window", "wall": "o5", "from": 1100, "width": 1500 }
  ],
  "furniture": [
    { "id": "bed", "label": "침대", "x": 200, "y": 5200, "w": 2000, "d": 1500 },
    { "id": "wardrobe", "label": "옷장", "x": 200, "y": 2360, "w": 1200, "d": 600 },
    { "id": "table", "label": "식탁", "x": 3300, "y": 5600, "w": 1200, "d": 800 },
    { "id": "sofa", "label": "소파", "x": 7900, "y": 2700, "w": 900, "d": 1700 },
    { "id": "shoes", "label": "신발장", "x": 2200, "y": 200, "w": 1400, "d": 450 }
  ],
  "rooms": [
    { "id": "hall", "label": "현관", "at": [7400, 1200] },
    { "id": "bedroom", "label": "침실", "at": [1400, 4200] },
    { "id": "living", "label": "거실", "at": [5600, 3900] }
  ],
  "start": [4800, 1450],
  "dims": [
    { "axis": "x", "from": "outer.0", "to": "outer.1", "side": "bottom", "row": 1 },
    { "axis": "x", "from": "outer.0", "to": "shoes.min", "side": "bottom" },
    { "axis": "x", "from": "d1.start", "to": "d1.end", "side": "bottom" },
    { "axis": "x", "from": "d1.end", "to": "outer.1", "side": "bottom" },
    { "axis": "x", "from": "outer.5", "to": "w2.b", "side": "top" },
    { "axis": "x", "from": "win1.end", "to": "win1.start", "side": "top" },
    { "axis": "x", "from": "win1.start", "to": "outer.4", "side": "top" },
    { "axis": "x", "from": "outer.3", "to": "outer.2", "side": "top" },
    { "axis": "y", "from": "outer.0", "to": "outer.5", "side": "left", "row": 1 },
    { "axis": "y", "from": "outer.0", "to": "w1.a", "side": "left" },
    { "axis": "y", "from": "w1.a", "to": "win2.end", "side": "left" },
    { "axis": "y", "from": "win2.end", "to": "win2.start", "side": "left" },
    { "axis": "y", "from": "outer.1", "to": "sofa.min", "side": "right" },
    { "axis": "y", "from": "outer.3", "to": "outer.4", "side": "right" },
    { "axis": "x", "from": "outer.0", "to": "d2.start", "side": "in", "at": 1900 },
    { "axis": "x", "from": "d2.start", "to": "d2.end", "side": "in", "at": 1900 },
    { "axis": "x", "from": "d2.end", "to": "w2.a", "side": "in", "at": 1900 },
    { "axis": "x", "from": "w2.a", "to": "d3.start", "side": "in", "at": 1900 },
    { "axis": "x", "from": "d3.start", "to": "d3.end", "side": "in", "at": 1900 },
    { "axis": "y", "from": "w1.a", "to": "bed.min", "side": "in", "at": 2600 },
    { "axis": "x", "from": "table.max", "to": "outer.4", "side": "in", "at": 6000 },
    { "axis": "y", "from": "table.max", "to": "outer.4", "side": "in", "at": 4800 }
  ]
};
