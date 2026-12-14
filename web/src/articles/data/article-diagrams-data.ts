// Generated from immutable local assets by scripts/iw-next-prepare.mjs.
export type VectorTag = "g"|"path"|"rect"|"circle"|"ellipse"|"line"|"polyline"|"polygon"|"text"
export type VectorAttribute = "x"|"y"|"x1"|"x2"|"y1"|"y2"|"cx"|"cy"|"r"|"rx"|"ry"|"width"|"height"|"d"|"points"|"transform"|"fill"|"stroke"|"stroke-width"|"stroke-dasharray"|"stroke-linecap"|"stroke-linejoin"|"text-anchor"|"font-size"|"font-family"|"paint-order"|"opacity"|"fill-opacity"|"stroke-opacity"|"class"
export type VectorNode = Readonly<{tag:VectorTag,attrs:Readonly<Partial<Record<VectorAttribute,string>>>,children:readonly (VectorNode|string)[]}>
export type Diagram = Readonly<{viewBox:string,title:string,description:string,nodes:readonly VectorNode[]}>
export const diagrams: Readonly<Record<string,Diagram>> = {
  "iw-awe-frames": {
    "viewBox": "0 0 360 480",
    "title": "One cup, wider attention",
    "description": "An upper frame holds a cup alone. A lower wider frame holds the same cup with labels for making, sharing and place. Neither frame is ranked above the other.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "95",
          "y": "35",
          "width": "170",
          "height": "130",
          "rx": "8",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M155 60h50v32q0 22-25 22t-25-22z M205 67q32-3 24 22q-6 12-24 10",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "153",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "One object"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "215",
          "width": "310",
          "height": "235",
          "rx": "8",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "255",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Making"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M155 285h50v32q0 22-25 22t-25-22z M205 292q32-3 24 22q-6 12-24 10",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "83",
          "y": "385",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Sharing"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "277",
          "y": "385",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Place"
        ]
      }
    ]
  },
  "iw-gratitude-connections": {
    "viewBox": "0 0 360 480",
    "title": "Gratitude as a possible response",
    "description": "Three vertically connected boxes show support received, recognition and chosen response. A note says no debt implied. The arrows illustrate a possible reflection, not an obligation to repay.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "22",
          "y": "35",
          "width": "316",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "89",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Support received"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 132v35m-8-9 8 9 8-9",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "22",
          "y": "170",
          "width": "316",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "224",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Recognition"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 267v35m-8-9 8 9 8-9",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "22",
          "y": "305",
          "width": "316",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "359",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Chosen response"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "452",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "No debt implied"
        ]
      }
    ]
  },
  "iw-flow-feedback": {
    "viewBox": "0 0 360 480",
    "title": "A task loop, not a flow score",
    "description": "Goal, action, feedback and adjustment form a vertical sequence, with a return arrow from adjustment to goal. This shows task organization rather than measuring or guaranteeing flow.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "65",
          "y": "25",
          "width": "250",
          "height": "65",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "190",
          "y": "67",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Goal"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M190 94v20m-7-7 7 7 7-7",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "65",
          "y": "120",
          "width": "250",
          "height": "65",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "190",
          "y": "162",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Action"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M190 189v20m-7-7 7 7 7-7",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "65",
          "y": "215",
          "width": "250",
          "height": "65",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "190",
          "y": "257",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Feedback"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M190 284v20m-7-7 7 7 7-7",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "65",
          "y": "310",
          "width": "250",
          "height": "65",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "190",
          "y": "352",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Adjustment"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M65 342H30V57h25m-9-8 9 8-9 8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "432",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A task loop"
        ]
      }
    ]
  },
  "iw-emotion-vocabulary": {
    "viewBox": "0 0 360 480",
    "title": "Trying more particular words",
    "description": "The broad word uneasy branches to worried, exposed and unsure. A question asks which word fits. These are original illustrative possibilities, not a reproduced feeling wheel or universal taxonomy.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "85",
          "y": "35",
          "width": "190",
          "height": "75",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "83",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Uneasy"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 115v65M60 180h240M60 180v45M180 180v45M300 180v45",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "60",
          "y": "265",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Worried"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "265",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Exposed"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "265",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Unsure"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "370",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Which word fits?"
        ]
      }
    ]
  },
  "iw-affect-axes": {
    "viewBox": "0 0 360 480",
    "title": "Two descriptive dimensions",
    "description": "An empty horizontal axis runs from unpleasant on the left to pleasant on the right. An empty vertical axis runs from less active below to more active above. No person, emotion or measurement is plotted.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M18 240h324m-10-8 10 8-10 8M180 395V100m-8 10 8-10 8 10",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "76",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "More active"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "435",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Less active"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "80",
          "y": "280",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Unpleasant"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "285",
          "y": "280",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Pleasant"
        ]
      }
    ]
  },
  "iw-emotion-episode": {
    "viewBox": "0 0 360 480",
    "title": "Looking at an episode",
    "description": "Three linked boxes name situation, felt response and possible actions. This is an original sequence for reflection, not a claim that all emotional episodes unfold in one fixed order.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "35",
          "width": "300",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "87",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Situation"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 127v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "175",
          "width": "300",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "227",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Felt response"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 267v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "315",
          "width": "300",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "367",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Possible actions"
        ]
      }
    ]
  },
  "iw-inward-outward": {
    "viewBox": "0 0 360 480",
    "title": "Care in two directions",
    "description": "Two boxes name care for self, including rest and limits, and care with others, including consent and reciprocity. Opposite arrows invite attention to both directions, not a measured exchange.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "130",
          "rx": "14",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "97",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Care for self"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "142",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Rest · limits"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "295",
          "width": "320",
          "height": "130",
          "rx": "14",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "347",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Care with others"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "392",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Consent · reciprocity"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M140 190v88m-8-8 8 8 8-8M220 280v-88m-8 8 8-8 8 8",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "fill": "none"
        },
        "children": []
      }
    ]
  },
  "iw-regenerative-choices": {
    "viewBox": "0 0 360 480",
    "title": "Several possible responses",
    "description": "A need for certainty branches toward ask, pause and set a limit. The bottom text says choose for context. It illustrates several possibilities, not a compulsory opposite to an emotion.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "30",
          "width": "300",
          "height": "95",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "72",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A need for"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "107",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "certainty"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 132v55M60 187h240M60 187v52M180 187v52M300 187v52",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "60",
          "y": "285",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Ask"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "285",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Pause"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "285",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Set"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "321",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "a limit"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "425",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Choose for context"
        ]
      }
    ]
  },
  "iw-compassion-response": {
    "viewBox": "0 0 360 480",
    "title": "A caring response with room for an answer",
    "description": "Three boxes show notice, ask and respond. Arrows suggest one possible caring exchange, in which the other person can say what is wanted.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "35",
          "width": "300",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "87",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Notice"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 127v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "175",
          "width": "300",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "227",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Ask"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 267v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "315",
          "width": "300",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "367",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Respond"
        ]
      }
    ]
  },
  "iw-equanimity-attention": {
    "viewBox": "0 0 360 480",
    "title": "Attention amid different experiences",
    "description": "Pleasant, unpleasant and neutral connect to an open circle labeled attention. No values or people are ranked; the lines have equal weight.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "240",
          "r": "78",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "250",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Attention"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "70",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Pleasant"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "82",
          "y": "410",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Unpleasant"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "282",
          "y": "410",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Neutral"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 88v67M91 380l45-75M273 380l-45-75",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      }
    ]
  },
  "iw-courage-choice": {
    "viewBox": "0 0 360 480",
    "title": "Considering a chosen step",
    "description": "Three boxes ask what matters, identify risk and support, and name a chosen step. The diagram contains no bravery score or demand to enter danger.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "87",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What matters?"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 127v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "175",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "227",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Risk and support"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 267v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "315",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "367",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A chosen step"
        ]
      }
    ]
  },
  "iw-shame-perspective": {
    "viewBox": "0 0 360 480",
    "title": "One event within a wider life",
    "description": "A large circle labeled a whole person contains a smaller box labeled one event. Space remains around the box, with the words room for more.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "155",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "122",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A whole person"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "80",
          "y": "190",
          "width": "200",
          "height": "85",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "242",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "One event"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Room for more"
        ]
      }
    ]
  },
  "iw-guilt-repair": {
    "viewBox": "0 0 360 480",
    "title": "Three questions about responsibility",
    "description": "Three boxes ask what happened, what is my part and possible repair. The question marks leave responsibility and the appropriate next step open.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "87",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What happened?"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 127v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "175",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "227",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is my part?"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 267v38m-8-8 8 8 8-8",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "315",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "367",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Possible repair?"
        ]
      }
    ]
  },
  "iw-grief-rhythms": {
    "viewBox": "0 0 360 480",
    "title": "Experiences connected without a timetable",
    "description": "Memory, sorrow and ordinary moment are joined as three points without arrows, numbers or a starting point. A note says no fixed order.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 110L70 355h220z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "85",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Memory"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "70",
          "y": "385",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Sorrow"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "285",
          "y": "385",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Ordinary"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "285",
          "y": "418",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "moment"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "460",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "No fixed order"
        ]
      }
    ]
  },
  "iw-fear-context": {
    "viewBox": "0 0 360 480",
    "title": "Circumstances and anticipation",
    "description": "Two connected boxes distinguish what is known now from what is anticipated. Neither box is marked safe or unsafe.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "40",
          "width": "320",
          "height": "140",
          "rx": "14",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "97",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Known now"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "145",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is here?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "140",
          "rx": "14",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "345",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Anticipated"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "393",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What may happen?"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M155 195v80m-7-7 7 7 7-7M205 275v-80m-7 7 7-7 7 7",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "fill": "none"
        },
        "children": []
      }
    ]
  },
  "iw-anger-response": {
    "viewBox": "0 0 360 480",
    "title": "A feeling and several possible actions",
    "description": "A box labeled anger branches to speak, pause and seek change. The drawing distinguishes the feeling from possible actions without assigning a correct response.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "80",
          "y": "35",
          "width": "200",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "87",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Anger"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 127v65M60 192h240M60 192v50M180 192v50M300 192v50",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "60",
          "y": "285",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Speak"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "285",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Pause"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "285",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Seek"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "320",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "change"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "425",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Different choices"
        ]
      }
    ]
  },
  "iw-jealousy-context": {
    "viewBox": "0 0 360 480",
    "title": "Three people, separate relationships",
    "description": "Maya, Dev and Leon form a triangle. A question sits beside Maya and Dev.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 110L75 335h210z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "80",
          "r": "55",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Maya"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "75",
          "cy": "370",
          "r": "55",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "75",
          "y": "380",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Dev"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "285",
          "cy": "370",
          "r": "55",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "285",
          "y": "380",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Leon"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "95",
          "y": "205",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "36",
          "fill": "var(--text-primary)"
        },
        "children": [
          "?"
        ]
      }
    ]
  },
  "iw-envy-context": {
    "viewBox": "0 0 360 480",
    "title": "Two lives and possible choices",
    "description": "Separate panels name Rosa’s exhibition and Amira’s painting. Branches offer Ask, Make and Wait.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "25",
          "width": "310",
          "height": "110",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "67",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Rosa’s"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "102",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "exhibition notice"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "195",
          "width": "310",
          "height": "110",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "237",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Amira’s"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "272",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "painting"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 315v45M65 360h230M65 360v30M180 360v30M295 360v30",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "65",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Ask"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Make"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "295",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Wait"
        ]
      }
    ]
  },
  "iw-resentment-context": {
    "viewBox": "0 0 360 480",
    "title": "Questions to distinguish",
    "description": "Separate boxes name perceived wrong, known details and possible response, with reversible arrows.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "25",
          "width": "320",
          "height": "90",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "78",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Perceived wrong"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M165 127v50m-7-7 7 7 7-7M195 177v-50m-7 7 7-7 7 7",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "180",
          "width": "320",
          "height": "90",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "233",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Known details"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M165 282v50m-7-7 7 7 7-7M195 332v-50m-7 7 7-7 7 7",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "335",
          "width": "320",
          "height": "90",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "388",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Possible response"
        ]
      }
    ]
  },
  "iw-bitterness-context": {
    "viewBox": "0 0 360 480",
    "title": "An event and a wider story",
    "description": "A hiring decision sits above a larger-story box. A new workshop instruction remains separate below.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "25",
          "width": "300",
          "height": "95",
          "rx": "8",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "80",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Hiring decision"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 135v35M35 195h290v110H35z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "235",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Never listened to?"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "275",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A larger story"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "365",
          "width": "300",
          "height": "85",
          "rx": "8",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "415",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A new instruction"
        ]
      }
    ]
  },
  "iw-loneliness-context": {
    "viewBox": "0 0 360 480",
    "title": "Questions about connection",
    "description": "Separate boxes ask about contacts and felt connection.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "125",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "How much contact?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "265",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "345",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "How connected?"
        ]
      }
    ]
  },
  "iw-tarot-queen-of-pentacles-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Pentacle detail",
    "description": "A five-point star inside a circle.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "128",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "180.000000000,120.000000000 241.717451491,309.946784409 80.139065789,192.553215591 279.860934211,192.553215591 118.282548509,309.946784409",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Pentacle detail"
        ]
      }
    ]
  },
  "iw-chakra-solar-plexus-chakra-manipura-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Manipura",
    "description": "Ten petals and a triangle.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(0.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(36.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(72.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(108.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(144.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(180.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(216.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(252.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(288.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(324.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "62",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "180.000000000,177.000000000 221.569219382,249.000000000 138.430780618,249.000000000",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "420",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Manipura"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "460",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Partial symbol"
        ]
      }
    ]
  },
  "iw-chakra-heart-chakra-anahata-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Anahata",
    "description": "Twelve petals and interlacing triangles.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(0.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(30.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(60.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(90.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(120.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(150.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(180.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(210.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(240.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(270.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(300.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "125",
          "rx": "24",
          "ry": "58",
          "transform": "rotate(330.000000000 180 225)",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "62",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "180.000000000,177.000000000 221.569219382,249.000000000 138.430780618,249.000000000",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "180.000000000,273.000000000 138.430780618,201.000000000 221.569219382,201.000000000",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "420",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Anahata"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "460",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Partial symbol"
        ]
      }
    ]
  },
  "iw-chakra-crown-chakra-sahasrara-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Sahasrara",
    "description": "Schematic downward lotus; petals not counted.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q88 340 88 365 Q106 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q111 340 111 365 Q129 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q134 340 134 365 Q152 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q157 340 157 365 Q175 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q180 340 180 365 Q198 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q203 340 203 365 Q221 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q226 340 226 365 Q244 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q249 340 249 365 Q267 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 Q272 340 272 365 Q290 260 180 170",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "100",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Sahasrara"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "420",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Schematic lotus"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "460",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Petals not counted"
        ]
      }
    ]
  },
  "iw-apathy-questions": {
    "viewBox": "0 0 360 480",
    "title": "Questions about engagement",
    "description": "Three separate boxes: Interest?, Energy?, Options?.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Interest?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "240",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Energy?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "335",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "390",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Options?"
        ]
      }
    ]
  },
  "iw-desire-craving-questions": {
    "viewBox": "0 0 360 480",
    "title": "An object and its meaning",
    "description": "Three separate boxes: What is wanted?, What matters in it?, What is possible?.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is wanted?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "240",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What matters in it?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "335",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "390",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is possible?"
        ]
      }
    ]
  },
  "iw-pride-questions": {
    "viewBox": "0 0 360 480",
    "title": "Looking at an achievement",
    "description": "Three separate boxes: Made, Learned, Shared.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Made"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "240",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Learned"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "335",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "390",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Shared"
        ]
      }
    ]
  },
  "iw-neutrality-questions": {
    "viewBox": "0 0 360 480",
    "title": "Three feeling descriptions",
    "description": "Three separate boxes: Pleasant, Neither, Unpleasant.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Pleasant"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "240",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Neither"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "335",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "390",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Unpleasant"
        ]
      }
    ]
  },
  "iw-willingness-questions": {
    "viewBox": "0 0 360 480",
    "title": "Choosing with a feeling present",
    "description": "Three separate boxes: What matters?, What is felt?, A chosen step?.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What matters?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "240",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is felt?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "335",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "390",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A chosen step?"
        ]
      }
    ]
  },
  "iw-acceptance-questions": {
    "viewBox": "0 0 360 480",
    "title": "Two questions together",
    "description": "Overlapping circles connect what is here and what can change.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "130",
          "cy": "215",
          "r": "100",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "230",
          "cy": "215",
          "r": "100",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "130",
          "y": "75",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is here?"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "230",
          "y": "385",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What can change?"
        ]
      }
    ]
  },
  "iw-love-room": {
    "viewBox": "0 0 360 480",
    "title": "Room for two people",
    "description": "Separate named circles leave room for self and other.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "110",
          "cy": "215",
          "r": "75",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "250",
          "cy": "215",
          "r": "75",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "110",
          "y": "220",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Self"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "250",
          "y": "220",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Other"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "85",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Room for both"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "395",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Care and consent"
        ]
      }
    ]
  },
  "iw-joy-moments": {
    "viewBox": "0 0 360 480",
    "title": "Ways a moment can matter",
    "description": "Moment, Shared and Remembered connect without a numbered order.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 100L65 335h230z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "80",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Moment"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "70",
          "y": "380",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Shared"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "285",
          "y": "380",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Remembered"
        ]
      }
    ]
  },
  "iw-peace-directions": {
    "viewBox": "0 0 360 480",
    "title": "Two connected concerns",
    "description": "Inner experience and life with others are linked in both directions.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "55",
          "width": "320",
          "height": "120",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "127",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Inner experience"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "300",
          "width": "320",
          "height": "120",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "372",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Life with others"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M155 190v90m-7-7 7 7 7-7M205 280v-90m-7 7 7-7 7 7",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      }
    ]
  },
  "iw-enlightenment-contexts": {
    "viewBox": "0 0 360 480",
    "title": "Two vocabularies",
    "description": "Separate panels identify Bodhi and Vedanta Self-knowledge, without arrows equating them.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "150",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "103",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Buddhist vocabulary"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "148",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "29",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Bodhi"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "280",
          "width": "320",
          "height": "150",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "338",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Vedanta vocabulary"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "383",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "29",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Self-knowledge"
        ]
      }
    ]
  },
  "iw-serenity-questions": {
    "viewBox": "0 0 360 480",
    "title": "Two practical questions",
    "description": "Separate boxes ask what can I do and what is not mine.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "128",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What can I do?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "280",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "363",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is not mine?"
        ]
      }
    ]
  },
  "iw-anxiety-questions": {
    "viewBox": "0 0 360 480",
    "title": "Different questions",
    "description": "Three boxes ask what might happen, what is known and what support is available.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "97",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What might happen?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "175",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "237",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is known?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "315",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "377",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What support?"
        ]
      }
    ]
  },
  "iw-depression-support": {
    "viewBox": "0 0 360 480",
    "title": "A person and support",
    "description": "A central person connects to three separately labeled forms of support without a ranking.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "195",
          "r": "65",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "200",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Person"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "65",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Professional care"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "345",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Practical help"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "425",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Companionship"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 85v40M180 265v45M130 250L80 390h20",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      }
    ]
  },
  "iw-overwhelm-demands": {
    "viewBox": "0 0 360 480",
    "title": "Demands and room",
    "description": "Separate boxes name demands, available room and possible changes.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "97",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Demands"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "175",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "237",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Available room"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "315",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "377",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Possible changes"
        ]
      }
    ]
  },
  "iw-confusion-learning": {
    "viewBox": "0 0 360 480",
    "title": "An open question",
    "description": "Three unconnected boxes read clarify terms, seek help and try an example; the bottom label reads An open question.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "97",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Clarify terms"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "175",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "237",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Seek help"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "315",
          "width": "320",
          "height": "105",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "377",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Try an example"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "470",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An open question"
        ]
      }
    ]
  },
  "iw-frustration-obstacle": {
    "viewBox": "0 0 360 480",
    "title": "A goal and an obstacle",
    "description": "A line from a goal meets an obstacle; a dashed alternative bends around it without promising success.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "100",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Goal"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M100 110v260M65 245h70M135 245h135",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "205",
          "y": "230",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Obstacle"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M100 160H40v245h200",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "195",
          "y": "450",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Another approach?"
        ]
      }
    ]
  },
  "iw-impatience-waiting": {
    "viewBox": "0 0 360 480",
    "title": "Two clocks",
    "description": "Separate circles name expected and actual time; neither is shown as morally better.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "120",
          "r": "75",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "350",
          "r": "75",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "125",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Expected"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "355",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Actual"
        ]
      }
    ]
  },
  "iw-disgust-contexts": {
    "viewBox": "0 0 360 480",
    "title": "Different contexts for aversion",
    "description": "A rectangle labeled Sensory aversion is separate from a dashed circle labeled Moral reaction.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "45",
          "width": "310",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "340",
          "r": "100",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "120",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Sensory aversion"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "345",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Moral reaction"
        ]
      }
    ]
  },
  "iw-contempt-judgment": {
    "viewBox": "0 0 360 480",
    "title": "Scope of a judgment",
    "description": "Separate boxes distinguish a specific action and a whole person.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "50",
          "width": "320",
          "height": "140",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "140",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A specific action"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "370",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A whole person"
        ]
      }
    ]
  },
  "iw-humiliation-dignity": {
    "viewBox": "0 0 360 480",
    "title": "An event and dignity",
    "description": "Two separate panels ask what happened and name a person’s dignity, without a ranking arrow.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "125",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What happened?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "280",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "360",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A person’s dignity"
        ]
      }
    ]
  },
  "iw-embarrassment-attention": {
    "viewBox": "0 0 360 480",
    "title": "A person in attention",
    "description": "A small circle labeled Person sits inside a larger dashed circle labeled Attention.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "220",
          "r": "140",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "220",
          "r": "48",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "225",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Person"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "80",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Attention"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Wanted or unwanted?"
        ]
      }
    ]
  },
  "iw-vulnerability-boundary": {
    "viewBox": "0 0 360 480",
    "title": "Choice and disclosure",
    "description": "A dashed circle surrounds the questions what to share and with whom.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "220",
          "r": "130",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2",
          "stroke-dasharray": "8 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "175",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What to share"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "265",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "With whom"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "425",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A chosen boundary"
        ]
      }
    ]
  },
  "iw-trust-scope": {
    "viewBox": "0 0 360 480",
    "title": "Questions about an agreement",
    "description": "Four separate boxes name the task, available evidence, an agreement and a later review.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "20",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "72",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "The task"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "135",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "187",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Available evidence"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "250",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "302",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An agreement"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "365",
          "width": "320",
          "height": "85",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "417",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A later review"
        ]
      }
    ]
  },
  "iw-hope-possibility": {
    "viewBox": "0 0 360 480",
    "title": "Desire and possibility",
    "description": "Separate panels name a desired outcome and an open possibility, without a probability scale.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A desired outcome"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An open possibility"
        ]
      }
    ]
  },
  "iw-excitement-anticipation": {
    "viewBox": "0 0 360 480",
    "title": "An anticipated occasion",
    "description": "A present point connects by a dashed line to a future occasion, with no numerical timeline.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "90",
          "r": "35",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 130v150",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "300",
          "width": "320",
          "height": "120",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "95",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Now"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "370",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An occasion ahead"
        ]
      }
    ]
  },
  "iw-enthusiasm-interest": {
    "viewBox": "0 0 360 480",
    "title": "Interest and participation",
    "description": "Separate panels name lively interest and a possible contribution.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Lively interest"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A contribution"
        ]
      }
    ]
  },
  "iw-empathy-perspectives": {
    "viewBox": "0 0 360 480",
    "title": "Two perspectives",
    "description": "Two separate circles labeled My view and Your account have a space between them.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "115",
          "r": "80",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "355",
          "r": "80",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "120",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "My view"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "360",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Your account"
        ]
      }
    ]
  },
  "iw-reverence-attention": {
    "viewBox": "0 0 360 480",
    "title": "Attention and response",
    "description": "Separate panels name what is encountered and how one responds.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What I encounter"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "How I respond"
        ]
      }
    ]
  },
  "iw-devotion-returning": {
    "viewBox": "0 0 360 480",
    "title": "Returning attention",
    "description": "A curved dashed path carries the labels Attend, Return and Care, without a finish line.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M100 90Q290 100 180 240Q50 340 250 410",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "105",
          "y": "75",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Attend"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "190",
          "y": "240",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Return"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "255",
          "y": "455",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Care"
        ]
      }
    ]
  },
  "iw-rws-reading": {
    "viewBox": "0 0 360 480",
    "title": "Reading a scene",
    "description": "An invented stick-figure scene sits inside a card outline, followed by the words scene and details.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "55",
          "y": "35",
          "width": "250",
          "height": "330",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "185",
          "cy": "120",
          "r": "30",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M185 155v95m0-70-50 40m50-40 45 45m-45 25-40 60m40-60 40 60",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Scene → details"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "450",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An invented image"
        ]
      }
    ]
  },
  "iw-thoth-symbols": {
    "viewBox": "0 0 360 480",
    "title": "Different symbolic references",
    "description": "Four separate labeled boxes identify image, astrology, Qabalah and ritual symbolism, without mapping specific correspondences.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "80",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "79",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Image"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "140",
          "width": "320",
          "height": "80",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "189",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Astrology"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "250",
          "width": "320",
          "height": "80",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "299",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Qabalah"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "360",
          "width": "320",
          "height": "80",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "409",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Ritual symbolism"
        ]
      }
    ]
  },
  "iw-marseille-pips": {
    "viewBox": "0 0 360 480",
    "title": "Repeated signs and number",
    "description": "Four groups of one, two, three and four circles illustrate repeated signs as a number pattern.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "75",
          "cy": "85",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "90",
          "y": "175",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "1"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "255",
          "cy": "85",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "285",
          "cy": "85",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "270",
          "y": "175",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "2"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "75",
          "cy": "285",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "105",
          "cy": "285",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "75",
          "cy": "315",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "90",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "3"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "255",
          "cy": "285",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "285",
          "cy": "285",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "255",
          "cy": "315",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "285",
          "cy": "315",
          "r": "11",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "270",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "4"
        ]
      }
    ]
  },
  "iw-tarot-structure": {
    "viewBox": "0 0 360 480",
    "title": "A familiar tarot structure",
    "description": "Three separate groups show 56 suit cards, 21 trumps and one Fool, totaling 78 cards.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "35",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "89",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "56 suit cards"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "170",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "224",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "21 trumps"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "305",
          "width": "320",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "359",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "1 Fool"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "450",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "29",
          "fill": "var(--text-primary)"
        },
        "children": [
          "78 cards"
        ]
      }
    ]
  },
  "iw-chakra-models": {
    "viewBox": "0 0 360 480",
    "title": "Different model counts",
    "description": "One column has five circles, another has seven. Labels read Five and Six plus one. The circles do not mark anatomical positions.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "95",
          "cy": "80",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "95",
          "cy": "124",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "95",
          "cy": "168",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "95",
          "cy": "212",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "95",
          "cy": "256",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "95",
          "y": "435",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Five"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "265",
          "cy": "80",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "265",
          "cy": "124",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "265",
          "cy": "168",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "265",
          "cy": "212",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "265",
          "cy": "256",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "265",
          "cy": "300",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "265",
          "cy": "344",
          "r": "13",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "265",
          "y": "435",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Six + one"
        ]
      }
    ]
  },
  "iw-worthy-love-questions": {
    "viewBox": "0 0 360 480",
    "title": "Two separate questions",
    "description": "Two panels ask about care and about a particular relationship.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Care and regard"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "This relationship"
        ]
      }
    ]
  },
  "iw-safe-context": {
    "viewBox": "0 0 360 480",
    "title": "A statement in context",
    "description": "Separate panels name here and now, and what needs attention.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Here and now"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What needs attention?"
        ]
      }
    ]
  },
  "iw-enough-context": {
    "viewBox": "0 0 360 480",
    "title": "Enough for what",
    "description": "Separate panels name a person and a particular task.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A person"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A particular task"
        ]
      }
    ]
  },
  "iw-perfect-loved": {
    "viewBox": "0 0 360 480",
    "title": "Standards and connection",
    "description": "Separate panels name a standard and a relationship.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A standard"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A relationship"
        ]
      }
    ]
  },
  "iw-others-emotions": {
    "viewBox": "0 0 360 480",
    "title": "Different parts of an exchange",
    "description": "Three separate boxes name my action, your experience and our agreement. No arrow assigns ownership.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "10",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "My action"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Your experience"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Our agreement"
        ]
      }
    ]
  },
  "iw-dangerous-world": {
    "viewBox": "0 0 360 480",
    "title": "Scope and detail",
    "description": "Separate panels name a broad story and a particular situation.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A broad story"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "This situation"
        ]
      }
    ]
  },
  "iw-broken-metaphor": {
    "viewBox": "0 0 360 480",
    "title": "Person and a difficulty",
    "description": "Separate panels name a person and a difficulty without drawing either as a damaged object.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "45",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "290",
          "width": "320",
          "height": "145",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "7 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "130",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A person"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "375",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A difficulty"
        ]
      }
    ]
  },
  "iw-reality-layers": {
    "viewBox": "0 0 360 480",
    "title": "Experience and response",
    "description": "Three separate frames name what happens, how I interpret and what I do next. No arrow says thoughts create events.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "15",
          "y": "35",
          "width": "330",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "91.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What happens"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "35",
          "y": "185",
          "width": "290",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "241.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "How I interpret"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "55",
          "y": "335",
          "width": "250",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "391.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What I do next"
        ]
      }
    ]
  },
  "iw-benevolent-questions": {
    "viewBox": "0 0 360 480",
    "title": "Encounter and hope",
    "description": "A circle encloses two separate questions: what is given and what is hoped for.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "145",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "100",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A world encountered"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "40",
          "y": "165",
          "width": "280",
          "height": "80",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "214.0",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is given?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "40",
          "y": "285",
          "width": "280",
          "height": "80",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "334.0",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is hoped for?"
        ]
      }
    ]
  },
  "iw-struggle-support": {
    "viewBox": "0 0 360 480",
    "title": "Effort with support",
    "description": "One difficulty branches toward two boxes labeled my effort and support. A note says more than struggle.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "35",
          "width": "310",
          "height": "90",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "89.0",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A real difficulty"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 130v48 M180 178 85 230 M180 178 275 230",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "10",
          "y": "245",
          "width": "155",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "87.5",
          "y": "301.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "My effort"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "195",
          "y": "245",
          "width": "155",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "272.5",
          "y": "301.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Support"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "More than struggle"
        ]
      }
    ]
  },
  "iw-money-purpose": {
    "viewBox": "0 0 360 480",
    "title": "Questions about money",
    "description": "Three separate boxes distinguish means of exchange, what is sought and how it is used.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "35",
          "width": "310",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "91.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Means of exchange"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "190",
          "width": "310",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "246.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What is sought?"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "345",
          "width": "310",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "401.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "How is it used?"
        ]
      }
    ]
  },
  "iw-source-questions": {
    "viewBox": "0 0 360 480",
    "title": "Different questions about the ultimate",
    "description": "Three frames name meaning of a name, a lived relationship and an open question without making them equivalent.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "35",
          "width": "310",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "91.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Meaning of a name"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "190",
          "width": "310",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "246.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A lived relationship"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "345",
          "width": "310",
          "height": "95",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180.0",
          "y": "401.5",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An open question"
        ]
      }
    ]
  },
  "iw-healing-care": {
    "viewBox": "0 0 360 480",
    "title": "Repair and care",
    "description": "Five schematic circles accompany the labels living processes and care can participate. They are not a cellular model.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "85",
          "cy": "140",
          "r": "35",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "110",
          "r": "40",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "275",
          "cy": "150",
          "r": "30",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "130",
          "cy": "245",
          "r": "35",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "235",
          "cy": "260",
          "r": "40",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "350",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Living processes"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "415",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Care can participate"
        ]
      }
    ]
  },
  "iw-ego-boundaries": {
    "viewBox": "0 0 360 480",
    "title": "A changing felt boundary",
    "description": "A solid circle and a dashed circle are labeled familiar boundary and changed boundary. The circles are metaphors, not measurements.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "150",
          "r": "90",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "355",
          "r": "90",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "8 12"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "155",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Familiar boundary"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "360",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Changed boundary"
        ]
      }
    ]
  },
  "iw-lucid-awareness": {
    "viewBox": "0 0 360 480",
    "title": "Awareness within a dream",
    "description": "A frame labeled a dream continues contains an oval reading I know I am dreaming.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "40",
          "width": "320",
          "height": "390",
          "rx": "24",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "95",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A dream continues"
        ]
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "245",
          "rx": "135",
          "ry": "85",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "235",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "I know"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "275",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "I am dreaming"
        ]
      }
    ]
  },
  "iw-peak-moment": {
    "viewBox": "0 0 360 480",
    "title": "A moment within a day",
    "description": "An unnumbered curve rises and falls, with labels a striking moment and an ordinary day continues. No axis measures consciousness.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M20 330 Q90 330 150 160 Q180 80 210 160 Q270 330 340 330",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "110",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A striking moment"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "405",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An ordinary day continues"
        ]
      }
    ]
  },
  "iw-psychedelic-accounts": {
    "viewBox": "0 0 360 480",
    "title": "Different aspects of an account",
    "description": "Three separate panels name perception, feeling and interpretation.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Perception"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Feeling"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Interpretation"
        ]
      }
    ]
  },
  "iw-mystical-context": {
    "viewBox": "0 0 360 480",
    "title": "Experience in context",
    "description": "Three separate panels name an experience, its interpretation and its tradition or setting.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An experience"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Its interpretation"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Tradition or setting"
        ]
      }
    ]
  },
  "iw-kundalini-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Symbol, context and account",
    "description": "A curved line accompanies three labels: symbol, context and account. It does not draw anatomy or a practice sequence.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M150 380 C75 365 75 285 150 285 C225 285 225 210 150 210 C75 210 75 135 150 135",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "250",
          "y": "140",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Symbol"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "250",
          "y": "250",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Context"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "250",
          "y": "365",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Account"
        ]
      }
    ]
  },
  "iw-dark-night-context": {
    "viewBox": "0 0 360 480",
    "title": "A term and its setting",
    "description": "Three separate frames name the text, its spiritual context and a person’s present situation.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "The text"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Spiritual context"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Present situation"
        ]
      }
    ]
  },
  "iw-nde-account": {
    "viewBox": "0 0 360 480",
    "title": "Reading a reported experience",
    "description": "Three separate frames name what was recalled, how it was described and what it means to the person.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What was recalled"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "How it was described"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Personal meaning"
        ]
      }
    ]
  },
  "iw-synchronicity-meaning": {
    "viewBox": "0 0 360 480",
    "title": "Two events and significance",
    "description": "Inner concern and outer event are separated by a label felt significance, with dashed curves rather than causal arrows.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Inner concern"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Outer event"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M70 145 Q20 240 70 330 M290 145 Q340 240 290 330",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "6 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Felt significance"
        ]
      }
    ]
  },
  "iw-obe-viewpoint": {
    "viewBox": "0 0 360 480",
    "title": "Viewpoint and body",
    "description": "A solid circle and a separated dashed circle sit within a frame labeled viewpoint in an account. They are conceptual symbols.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "35",
          "y": "40",
          "width": "290",
          "height": "390",
          "rx": "20",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "290",
          "r": "45",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "120",
          "r": "30",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "6 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "390",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Viewpoint in an account"
        ]
      }
    ]
  },
  "iw-shadow-disowned": {
    "viewBox": "0 0 360 480",
    "title": "Known and disowned qualities",
    "description": "A circle is divided by a dashed line, with labels known and disowned. Neither side is shaded as evil.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "240",
          "r": "145",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 95v290",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-dasharray": "6 5"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "105",
          "y": "225",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Known"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "255",
          "y": "225",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "21",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Disowned"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "420",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A conceptual boundary"
        ]
      }
    ]
  },
  "iw-self-ego": {
    "viewBox": "0 0 360 480",
    "title": "Ego and Self in a model",
    "description": "A smaller circle labeled ego sits within a larger circle labeled Self. A note calls it a theoretical relation.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "235",
          "r": "150",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "235",
          "r": "65",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "242",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Ego"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "125",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "27",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Self"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "435",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A theoretical relation"
        ]
      }
    ]
  },
  "iw-anima-images": {
    "viewBox": "0 0 360 480",
    "title": "Image, interpretation and person",
    "description": "Three separate panels name an inner image, an interpretation and an actual person.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An inner image"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An interpretation"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An actual person"
        ]
      }
    ]
  },
  "iw-hero-three-movements": {
    "viewBox": "0 0 360 480",
    "title": "Three movements in Campbell’s model",
    "description": "Departure, initiation and return form a vertical sequence with arrows.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Departure"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Initiation"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Return"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 135v44m-6-7 6 7 6-7 M180 290v44m-6-7 6 7 6-7",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      }
    ]
  },
  "iw-trickster-boundary": {
    "viewBox": "0 0 360 480",
    "title": "A boundary and a crossing",
    "description": "A curved line crosses a broken vertical boundary. The lines have no measurable scale.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 40v135m0 70v195",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M40 150Q270 100 290 240Q300 350 60 340",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "85",
          "y": "75",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Boundary"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "465",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An unexpected crossing"
        ]
      }
    ]
  },
  "iw-mother-vessel": {
    "viewBox": "0 0 360 480",
    "title": "A symbolic vessel",
    "description": "An open vessel-shaped curve surrounds the labels holding and letting grow.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M50 90Q30 300 180 370Q330 300 310 90",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "155",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "28",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Holding"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "250",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Letting grow"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "440",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A symbolic vessel"
        ]
      }
    ]
  },
  "iw-wise-guide": {
    "viewBox": "0 0 360 480",
    "title": "Encountering a guide",
    "description": "Three separate panels name an offer, a question and a choice.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "An offer"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "185",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A question"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "340",
          "width": "320",
          "height": "100",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "400",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "A choice"
        ]
      }
    ]
  },
  "iw-child-potential": {
    "viewBox": "0 0 360 480",
    "title": "Potential and emergence",
    "description": "A small circle rests inside an arch below the question what may emerge. A note says potential, not a forecast.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "480",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M60 355Q55 190 180 180Q305 170 300 355",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "220",
          "r": "38",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "115",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "25",
          "fill": "var(--text-primary)"
        },
        "children": [
          "What may emerge?"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "430",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "23",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Potential, not a forecast"
        ]
      }
    ]
  },
  "sg-overlap": {
    "viewBox": "0 0 480 320",
    "title": "Two circles, one shared measure",
    "description": "Two equal circles have centers A and B one radius apart. Their upper intersection P joins both centers in an equilateral triangle; the lens-shaped overlap is shaded.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "480",
          "height": "320",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M230.0,73.39745962155614 A100,100 0 0 1 230.0,246.60254037844385 A100,100 0 0 1 230.0,73.39745962155614 Z",
          "fill": "var(--border)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180.000000000",
          "cy": "160.000000000",
          "r": "100.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "3",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "280.000000000",
          "cy": "160.000000000",
          "r": "100.000000000",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "fill": "none",
          "stroke-dasharray": "9 5"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "180.000000000,160.000000000 280.000000000,160.000000000 230.000000000,73.397459622",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3.2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180.000000000",
          "cy": "160.000000000",
          "r": "3.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "280.000000000",
          "cy": "160.000000000",
          "r": "3.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "230.000000000",
          "cy": "73.397459622",
          "r": "3.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "170.0",
          "y": "188.0",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "A"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "292.0",
          "y": "188.0",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "B"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "230.0",
          "y": "57.39745962155614",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "P"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "240",
          "y": "300",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "AB = AP = BP"
        ]
      }
    ]
  },
  "sg-seven-circles": {
    "viewBox": "0 0 480 320",
    "title": "A six-around-one construction",
    "description": "Seven circles share radius sixty units. Six centers lie at equal sixty-degree steps around a central circle; black dots mark all seven centers.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "480",
          "height": "320",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "240.000000000",
          "cy": "160.000000000",
          "r": "60.000000000",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "fill": "none",
          "stroke-dasharray": "8 4"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "300.000000000",
          "cy": "160.000000000",
          "r": "60.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.6",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "270.000000000",
          "cy": "211.961524227",
          "r": "60.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.6",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "210.000000000",
          "cy": "211.961524227",
          "r": "60.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.6",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180.000000000",
          "cy": "160.000000000",
          "r": "60.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.6",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "210.000000000",
          "cy": "108.038475773",
          "r": "60.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.6",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "270.000000000",
          "cy": "108.038475773",
          "r": "60.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.6",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "240.000000000",
          "cy": "160.000000000",
          "r": "2.800000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "300.000000000",
          "cy": "160.000000000",
          "r": "2.800000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "270.000000000",
          "cy": "211.961524227",
          "r": "2.800000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "210.000000000",
          "cy": "211.961524227",
          "r": "2.800000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180.000000000",
          "cy": "160.000000000",
          "r": "2.800000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "210.000000000",
          "cy": "108.038475773",
          "r": "2.800000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "270.000000000",
          "cy": "108.038475773",
          "r": "2.800000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "240",
          "y": "310",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "7 circles · 1 radius"
        ]
      }
    ]
  },
  "sg-eightfold": {
    "viewBox": "0 0 480 320",
    "title": "Eightfold geometry from two squares",
    "description": "A solid-outlined square and a dashed-outlined square are inscribed in one circle. They differ in orientation by forty-five degrees, producing eight evenly spaced outer vertices.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "480",
          "height": "320",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "240.000000000",
          "cy": "160.000000000",
          "r": "110.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1.6",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "350.000000000,160.000000000 240.000000000,270.000000000 130.000000000,160.000000000 240.000000000,50.000000000",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3.2"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "317.781745931,237.781745931 162.218254069,237.781745931 162.218254069,82.218254069 317.781745931,82.218254069",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3.2",
          "stroke-dasharray": "9 5"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "240.000000000",
          "y1": "160.000000000",
          "x2": "350.000000000",
          "y2": "160.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.8",
          "stroke-dasharray": "4 5"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "240.000000000",
          "y1": "160.000000000",
          "x2": "317.781745931",
          "y2": "82.218254069",
          "stroke": "var(--text-primary)",
          "stroke-width": "2.8",
          "stroke-dasharray": "4 5"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M275,160 A35,35 0 0 0 264.74873734152914,135.25126265847084",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "140",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "45°"
        ]
      }
    ]
  },
  "sg-center-gates": {
    "viewBox": "0 0 480 320",
    "title": "Center, boundary and four approaches",
    "description": "An original explanatory schematic has a circular boundary, a centered square with four gateways at north east south and west, and a central circle and point. It is not a specific mandala or yantra.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "480",
          "height": "320",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "240.000000000",
          "cy": "160.000000000",
          "r": "130.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "3",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "150",
          "y": "70",
          "width": "180",
          "height": "180",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3.2"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "220",
          "y1": "70",
          "x2": "260",
          "y2": "70",
          "stroke": "var(--bg-surface)",
          "stroke-width": "7"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "220",
          "y1": "250",
          "x2": "260",
          "y2": "250",
          "stroke": "var(--bg-surface)",
          "stroke-width": "7"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "150",
          "y1": "140",
          "x2": "150",
          "y2": "180",
          "stroke": "var(--bg-surface)",
          "stroke-width": "7"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "330",
          "y1": "140",
          "x2": "330",
          "y2": "180",
          "stroke": "var(--bg-surface)",
          "stroke-width": "7"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M220 70 V50 H260 V70 M220 250 V270 H260 V250 M150 140 H130 V180 H150 M330 140 H350 V180 H330",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3.2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "240.000000000",
          "cy": "160.000000000",
          "r": "42.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "3",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "240.000000000",
          "cy": "160.000000000",
          "r": "4.000000000",
          "stroke": "var(--text-primary)",
          "stroke-width": "1",
          "fill": "var(--text-primary)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "240",
          "y": "22",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "N"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "403",
          "y": "168",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "E"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "240",
          "y": "316",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "S"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "77",
          "y": "168",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "W"
        ]
      }
    ]
  },
  "sg-golden-rectangle": {
    "viewBox": "0 0 480 320",
    "title": "A proportion that repeats within itself",
    "description": "A rectangle of height one and width phi is divided into a unit square on the left and a remaining strip of width one over phi on the right. Rotating the strip gives the original aspect ratio.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "480",
          "height": "320",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "95.0",
          "y": "70.0",
          "width": "291.246117975",
          "height": "180.0",
          "fill": "var(--border)",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "95.0",
          "y": "70.0",
          "width": "180.0",
          "height": "180.0",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "240.62305898749054",
          "y": "48",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "φ"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "72",
          "y": "168.0",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "1"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "185.0",
          "y": "168.0",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "square"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "330.62305898749054",
          "y": "168.0",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "1 / φ"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "240",
          "y": "303",
          "text-anchor": "middle",
          "fill": "var(--text-primary)",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "30",
          "paint-order": "stroke",
          "stroke": "var(--bg-surface)",
          "stroke-width": "5",
          "stroke-linejoin": "round"
        },
        "children": [
          "φ² = φ + 1"
        ]
      }
    ]
  },
  "bodygraph": {
    "viewBox": "0 0 560 640",
    "title": "Illustrative BodyGraph guide",
    "description": "Original simplified schematic, not a calculated or personal chart; sample connections only. Nine neutral Centers: Head, Ajna, Throat, G, Heart/Ego, Sacral, Solar Plexus, Spleen, Root. Circles are sample gate markers. No activation or complete topology is represented.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "class": "sample"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M280 100V150M280 220V260M280 330V385M280 445V505M310 295L400 325M250 410L145 430M310 410L415 430M145 430L250 535M415 430L310 535"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "class": "center"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M280 30L230 100H330Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M230 150H330L280 220Z"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "230",
              "y": "260",
              "width": "100",
              "height": "70",
              "rx": "6"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M280 350L330 400L280 450L230 400Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M380 295L435 350H360Z"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "230",
              "y": "475",
              "width": "100",
              "height": "65",
              "rx": "6"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M440 390L375 440L440 475Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M120 390L185 440L120 475Z"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "230",
              "y": "575",
              "width": "100",
              "height": "50",
              "rx": "6"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "class": "sample"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M280 450V475M280 540V575"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "class": "gate"
        },
        "children": [
          {
            "tag": "circle",
            "attrs": {
              "cx": "280",
              "cy": "100",
              "r": "5"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "280",
              "cy": "150",
              "r": "5"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "330",
              "cy": "400",
              "r": "5"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "375",
              "cy": "440",
              "r": "5"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {},
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "280",
              "y": "83"
            },
            "children": [
              "Head"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "280",
              "y": "178"
            },
            "children": [
              "Ajna"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "280",
              "y": "302"
            },
            "children": [
              "Throat"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "280",
              "y": "406"
            },
            "children": [
              "G"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "423",
              "y": "283"
            },
            "children": [
              "Heart/Ego"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "280",
              "y": "515"
            },
            "children": [
              "Sacral"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "450",
              "y": "500"
            },
            "children": [
              "Solar Plexus"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "110",
              "y": "500"
            },
            "children": [
              "Spleen"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "280",
              "y": "607"
            },
            "children": [
              "Root"
            ]
          }
        ]
      }
    ]
  }
}
