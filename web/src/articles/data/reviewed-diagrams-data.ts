import type { Diagram } from './article-diagrams-data'
export const reviewedDiagrams: Readonly<Record<string,Diagram & {readonly attrs?: Readonly<Record<string,string>>}>> = {
  "iw-b02-systems-iching-line-positions": {
    "viewBox": "0 0 360 480",
    "title": "Six line positions",
    "description": "Six solid lines, numbered bottom to top and grouped in threes.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke": "currentColor",
          "stroke-width": "8"
        },
        "children": [
          {
            "tag": "line",
            "attrs": {
              "x1": "80",
              "y1": "55",
              "x2": "230",
              "y2": "55"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "80",
              "y1": "110",
              "x2": "230",
              "y2": "110"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "80",
              "y1": "165",
              "x2": "230",
              "y2": "165"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "80",
              "y1": "260",
              "x2": "230",
              "y2": "260"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "80",
              "y1": "315",
              "x2": "230",
              "y2": "315"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "80",
              "y1": "370",
              "x2": "230",
              "y2": "370"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "28",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "45",
              "y": "64"
            },
            "children": [
              "6"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "45",
              "y": "119"
            },
            "children": [
              "5"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "45",
              "y": "174"
            },
            "children": [
              "4"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "45",
              "y": "269"
            },
            "children": [
              "3"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "45",
              "y": "324"
            },
            "children": [
              "2"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "45",
              "y": "379"
            },
            "children": [
              "1"
            ]
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M 250 45 L 270 45 L 270 175 L 250 175"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M 250 250 L 270 250 L 270 380 L 250 380"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "278",
              "y": "118"
            },
            "children": [
              "Upper"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "278",
              "y": "323"
            },
            "children": [
              "Lower"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "440",
              "text-anchor": "middle"
            },
            "children": [
              "Count from bottom"
            ]
          }
        ]
      }
    ]
  },
  "iw-b02-happy-perspectives": {
    "viewBox": "0 0 360 330",
    "title": "Perspectives on a day",
    "description": "Separate frames for pleasure, meaning and reflection.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "88",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "45",
          "cy": "56",
          "r": "13",
          "fill": "var(--gold)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "72",
          "y": "64",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Pleasant moment"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "121",
          "width": "336",
          "height": "88",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "45",
          "cy": "165",
          "r": "13",
          "fill": "var(--gold)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "72",
          "y": "173",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Meaningful activity"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "230",
          "width": "336",
          "height": "88",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "45",
          "cy": "274",
          "r": "13",
          "fill": "var(--gold)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "72",
          "y": "282",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Reflection"
        ]
      }
    ]
  },
  "iw-b02-hate-targets": {
    "viewBox": "0 0 360 330",
    "title": "Targets of an account",
    "description": "Person and group panels with empty bubbles.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "140",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "56",
          "cy": "61",
          "r": "16",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M30 106 Q56 74 82 106",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "115",
          "y": "36",
          "width": "190",
          "height": "38",
          "rx": "16",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "115",
          "y": "119",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "A person"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "178",
          "width": "336",
          "height": "140",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "40",
          "cy": "226",
          "r": "11",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "70",
          "cy": "226",
          "r": "11",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M23 263 Q40 241 56 263 M54 263 Q70 241 87 263",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "115",
          "y": "202",
          "width": "190",
          "height": "38",
          "rx": "16",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "115",
          "y": "285",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "A group"
        ]
      }
    ]
  },
  "iw-b03-hexagram-3-lines": {
    "viewBox": "0 0 360 380",
    "title": "Hexagram 3 lines",
    "description": "Bottom up: solid, broken, broken, broken, solid, broken.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24",
          "font-family": "sans-serif"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "48"
            },
            "children": [
              "6"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "100"
            },
            "children": [
              "5"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "152"
            },
            "children": [
              "4"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "204"
            },
            "children": [
              "3"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "256"
            },
            "children": [
              "2"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "308"
            },
            "children": [
              "1"
            ]
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "var(--gold)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "28",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "28",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "80",
              "width": "200",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "132",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "132",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "184",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "184",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "236",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "236",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "288",
              "width": "200",
              "height": "18"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "70",
          "y1": "172",
          "x2": "290",
          "y2": "172",
          "stroke": "var(--bg-surface)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "80",
          "y": "354",
          "fill": "currentColor",
          "font-size": "24",
          "font-family": "sans-serif"
        },
        "children": [
          "Bottom to top"
        ]
      }
    ]
  },
  "iw-b03-hexagram-4-lines": {
    "viewBox": "0 0 360 380",
    "title": "Hexagram 4 lines",
    "description": "Bottom up: broken, solid, broken, broken, broken, solid.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24",
          "font-family": "sans-serif"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "48"
            },
            "children": [
              "6"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "100"
            },
            "children": [
              "5"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "152"
            },
            "children": [
              "4"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "204"
            },
            "children": [
              "3"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "256"
            },
            "children": [
              "2"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "20",
              "y": "308"
            },
            "children": [
              "1"
            ]
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "var(--gold)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "28",
              "width": "200",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "80",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "80",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "132",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "132",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "184",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "184",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "236",
              "width": "200",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "80",
              "y": "288",
              "width": "90",
              "height": "18"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "190",
              "y": "288",
              "width": "90",
              "height": "18"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "70",
          "y1": "172",
          "x2": "290",
          "y2": "172",
          "stroke": "var(--bg-surface)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "80",
          "y": "354",
          "fill": "currentColor",
          "font-size": "24",
          "font-family": "sans-serif"
        },
        "children": [
          "Bottom to top"
        ]
      }
    ]
  },
  "iw-b03-ferry-crossing": {
    "viewBox": "0 0 360 360",
    "title": "Ferry crossing",
    "description": "Terminals linked both ways.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "30",
          "width": "300",
          "height": "80",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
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
          "fill": "currentColor",
          "font-size": "26"
        },
        "children": [
          "St. George"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "160",
          "y1": "130",
          "x2": "160",
          "y2": "230",
          "stroke": "var(--gold)",
          "stroke-width": "5"
        },
        "children": []
      },
      {
        "tag": "polyline",
        "attrs": {
          "points": "148,215 160,230 172,215",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "5"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "200",
          "y1": "230",
          "x2": "200",
          "y2": "130",
          "stroke": "var(--gold)",
          "stroke-width": "5"
        },
        "children": []
      },
      {
        "tag": "polyline",
        "attrs": {
          "points": "188,145 200,130 212,145",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "5"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "250",
          "width": "300",
          "height": "80",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "300",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "26"
        },
        "children": [
          "Whitehall"
        ]
      }
    ]
  },
  "iw-b03-systems-integral-perspectives": {
    "viewBox": "0 0 360 400",
    "title": "Four perspectives",
    "description": "Individual and collective, interior and exterior perspectives.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "82",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "47",
          "fill": "currentColor",
          "font-size": "25"
        },
        "children": [
          "Individual interior"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "78",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "Experience"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "110",
          "width": "336",
          "height": "82",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "145",
          "fill": "currentColor",
          "font-size": "25"
        },
        "children": [
          "Individual exterior"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "176",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "Action"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "208",
          "width": "336",
          "height": "82",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "243",
          "fill": "currentColor",
          "font-size": "25"
        },
        "children": [
          "Collective interior"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "274",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "Shared meaning"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "306",
          "width": "336",
          "height": "82",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "341",
          "fill": "currentColor",
          "font-size": "25"
        },
        "children": [
          "Collective exterior"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "372",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "Arrangements"
        ]
      }
    ]
  },
  "iw-b03-systems-spiral-conditions-coping": {
    "viewBox": "0 0 360 300",
    "title": "Conditions and coping",
    "description": "A two-way relationship, not a sequence.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "20",
          "width": "320",
          "height": "90",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "73",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "26"
        },
        "children": [
          "Life conditions"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "180",
          "y1": "123",
          "x2": "180",
          "y2": "177",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "polyline",
        "attrs": {
          "points": "169,134 180,123 191,134",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "polyline",
        "attrs": {
          "points": "169,166 180,177 191,166",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "190",
          "width": "320",
          "height": "90",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "243",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "26"
        },
        "children": [
          "Ways of coping"
        ]
      }
    ]
  },
  "iw-b04-calm-pause-reply": {
    "viewBox": "0 0 360 280",
    "title": "Pause and reply",
    "description": "A pause mark above an outlined reply card.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "18",
          "width": "312",
          "height": "244",
          "rx": "18",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "162",
          "y1": "49",
          "x2": "162",
          "y2": "91",
          "stroke": "var(--gold)",
          "stroke-width": "8"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "192",
          "y1": "49",
          "x2": "192",
          "y2": "91",
          "stroke": "var(--gold)",
          "stroke-width": "8"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "67",
          "y": "137",
          "width": "226",
          "height": "83",
          "rx": "10",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "188",
          "text-anchor": "middle",
          "font-size": "27",
          "fill": "currentColor"
        },
        "children": [
          "Reply"
        ]
      }
    ]
  },
  "iw-b04-relic-container-diagram": {
    "viewBox": "0 0 360 300",
    "title": "Relic and reliquary",
    "description": "A conceptual container encloses a labeled relic.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "20",
          "width": "310",
          "height": "260",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "60",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "26"
        },
        "children": [
          "Reliquary"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "90",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "container"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "65",
          "y": "115",
          "width": "230",
          "height": "110",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "165",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "26"
        },
        "children": [
          "Relic"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "197",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "contents"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "260",
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "Conceptual only"
        ]
      }
    ]
  },
  "iw-b04-crystal-structure-object": {
    "viewBox": "0 0 360 500",
    "title": "Structure and object",
    "description": "A repeating dot pattern and a separate worked outline.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "8",
          "y": "8",
          "width": "344",
          "height": "484",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "30",
          "y": "55",
          "font-size": "26",
          "fill": "currentColor"
        },
        "children": [
          "Periodic example"
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "var(--gold)"
        },
        "children": [
          {
            "tag": "circle",
            "attrs": {
              "cx": "70",
              "cy": "95",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "125",
              "cy": "95",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "95",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "235",
              "cy": "95",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "290",
              "cy": "95",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "70",
              "cy": "140",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "125",
              "cy": "140",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "140",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "235",
              "cy": "140",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "290",
              "cy": "140",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "70",
              "cy": "185",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "125",
              "cy": "185",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "185",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "235",
              "cy": "185",
              "r": "8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "290",
              "cy": "185",
              "r": "8"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "30",
          "y": "231",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Conceptual, not atomic"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "25",
          "y1": "254",
          "x2": "335",
          "y2": "254",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "30",
          "y": "297",
          "font-size": "26",
          "fill": "currentColor"
        },
        "children": [
          "Worked outline"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 325 L245 377 L224 449 L136 449 L115 377 Z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "5"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 325 L180 449 M115 377 L245 377",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "30",
          "y": "482",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Not a specific object"
        ]
      }
    ]
  },
  "iw-b04-waiting-lines": {
    "viewBox": "0 0 360 300",
    "title": "Waiting lines",
    "description": "Bottom up: three solid, broken, solid, broken.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "12"
        },
        "children": [
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "40",
              "x2": "150",
              "y2": "40"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "180",
              "y1": "40",
              "x2": "240",
              "y2": "40"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "80",
              "x2": "240",
              "y2": "80"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "120",
              "x2": "150",
              "y2": "120"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "180",
              "y1": "120",
              "x2": "240",
              "y2": "120"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "160",
              "x2": "240",
              "y2": "160"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "200",
              "x2": "240",
              "y2": "200"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "240",
              "x2": "240",
              "y2": "240"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24",
          "font-family": "sans-serif"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "48"
            },
            "children": [
              "6"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "88"
            },
            "children": [
              "5"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "128"
            },
            "children": [
              "4"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "168"
            },
            "children": [
              "3"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "208"
            },
            "children": [
              "2"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "248"
            },
            "children": [
              "1"
            ]
          }
        ]
      }
    ]
  },
  "iw-b04-conflict-lines": {
    "viewBox": "0 0 360 300",
    "title": "Conflict lines",
    "description": "Bottom up: broken, solid, broken, three solid.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "12"
        },
        "children": [
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "40",
              "x2": "240",
              "y2": "40"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "80",
              "x2": "240",
              "y2": "80"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "120",
              "x2": "240",
              "y2": "120"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "160",
              "x2": "150",
              "y2": "160"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "180",
              "y1": "160",
              "x2": "240",
              "y2": "160"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "200",
              "x2": "240",
              "y2": "200"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "90",
              "y1": "240",
              "x2": "150",
              "y2": "240"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "180",
              "y1": "240",
              "x2": "240",
              "y2": "240"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24",
          "font-family": "sans-serif"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "48"
            },
            "children": [
              "6"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "88"
            },
            "children": [
              "5"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "128"
            },
            "children": [
              "4"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "168"
            },
            "children": [
              "3"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "208"
            },
            "children": [
              "2"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "275",
              "y": "248"
            },
            "children": [
              "1"
            ]
          }
        ]
      }
    ]
  },
  "iw-tarot-depth-tarot-reading-cards": {
    "viewBox": "0 0 360 360",
    "title": "Crossing card",
    "description": "An obstacle card crosses the significator.",
    "nodes": [
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "42",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Significator"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "120",
          "y": "60",
          "width": "120",
          "height": "190",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "65",
          "y": "123",
          "width": "230",
          "height": "70",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "166",
          "text-anchor": "middle",
          "font-size": "25",
          "fill": "currentColor"
        },
        "children": [
          "Obstacle"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "305",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Waite's layout"
        ]
      }
    ]
  },
  "iw-tarot-depth-tarot-reading-context": {
    "viewBox": "0 0 360 490",
    "title": "Context, not a keyword",
    "description": "Scene, neighbors and inquiry shape interpretation, not a sequence.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "20",
              "width": "320",
              "height": "100",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "145",
              "width": "320",
              "height": "100",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "270",
              "width": "320",
              "height": "100",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M20 70H9V422H20 M340 70H351V422H340"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "395",
              "width": "320",
              "height": "70",
              "rx": "12"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "64"
            },
            "children": [
              "Pictured scene"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "96"
            },
            "children": [
              "What stands out?"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "189"
            },
            "children": [
              "Neighboring cards"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "221"
            },
            "children": [
              "What connects?"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "314"
            },
            "children": [
              "Inquiry and person"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "346"
            },
            "children": [
              "What is at stake?"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "438"
            },
            "children": [
              "Interpretation"
            ]
          }
        ]
      }
    ]
  },
  "iw-depth-r3-systems-numerology-inputs": {
    "viewBox": "0 0 360 520",
    "title": "Personal-year context",
    "description": "Bender’s inputs and boundaries.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "204",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "54",
          "font-size": "26"
        },
        "children": [
          "Cycle inputs"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "98",
          "font-size": "24"
        },
        "children": [
          "Birth month"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "140",
          "font-size": "24"
        },
        "children": [
          "Birth day"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "182",
          "font-size": "24"
        },
        "children": [
          "Chosen year"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "180",
          "y1": "220",
          "x2": "180",
          "y2": "258",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "polyline",
        "attrs": {
          "points": "170,248 180,258 190,248",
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
          "y": "296",
          "text-anchor": "middle",
          "font-size": "26"
        },
        "children": [
          "Personal year"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "328",
          "width": "336",
          "height": "180",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "370",
          "font-size": "26"
        },
        "children": [
          "Boundary choice"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "414",
          "font-size": "24"
        },
        "children": [
          "Calendar year"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "454",
          "font-size": "24"
        },
        "children": [
          "or birthday"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "490",
          "font-size": "24"
        },
        "children": [
          "Bender’s alternatives"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-depth-r3-yoga-hatha-still-life": {
    "viewBox": "0 0 360 420",
    "title": "Posture labels",
    "description": "Orientation and shape; no sequence.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "196",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "56",
          "font-size": "26"
        },
        "children": [
          "Orientation"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "100",
          "font-size": "24"
        },
        "children": [
          "Standing"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "142",
          "font-size": "24"
        },
        "children": [
          "Sitting"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "184",
          "font-size": "24"
        },
        "children": [
          "Supine"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "232",
          "width": "336",
          "height": "176",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "278",
          "font-size": "26"
        },
        "children": [
          "Shape"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "32",
          "y1": "294",
          "x2": "328",
          "y2": "294",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "336",
          "font-size": "24"
        },
        "children": [
          "Forward bending"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "380",
          "font-size": "24"
        },
        "children": [
          "Twisting"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-content-depth-content-now-aim": {
    "viewBox": "0 0 360 320",
    "title": "Lunch and a later aim",
    "description": "Leila enjoys lunch, then plans a course. Two occasions, not a ranking.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "16",
          "y": "16",
          "width": "328",
          "height": "132",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "66",
          "cy": "72",
          "rx": "30",
          "ry": "18",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M36 72 Q42 116 66 116 Q90 116 96 72",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "116",
          "y": "62",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Lunch now"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "116",
          "y": "100",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Enjoying this"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "16",
          "y": "172",
          "width": "328",
          "height": "132",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "42",
          "y": "202",
          "width": "48",
          "height": "64",
          "rx": "4",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M54 220 H78 M54 234 H78 M54 248 H70",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "116",
          "y": "220",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Course later"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "116",
          "y": "258",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Planning this"
        ]
      }
    ],
    "attrs": {
      "width": "360"
    }
  },
  "iw-depth17-positive-emotions-resource": {
    "viewBox": "0 0 360 420",
    "title": "Possible resource building",
    "description": "Interest, exploration, later skill. Dotted connections indicate possibilities.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "20",
              "width": "300",
              "height": "80",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 100V170M180 250V320",
              "stroke-dasharray": "5 7"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "170",
              "width": "300",
              "height": "80",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "320",
              "width": "300",
              "height": "80",
              "rx": "12"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "68"
            },
            "children": [
              "Interest"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "218"
            },
            "children": [
              "Exploration"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "368"
            },
            "children": [
              "Later skill"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor"
    }
  },
  "iw-depth17-systems-zen-hd-observation": {
    "viewBox": "0 0 360 260",
    "title": "Conditioning contrast",
    "description": "Filled: conditioning. Open: conditioned.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "40",
          "y": "28",
          "width": "64",
          "height": "64",
          "rx": "8",
          "fill": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "125",
          "y": "70",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "Defined"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "40",
          "y": "145",
          "width": "64",
          "height": "64",
          "rx": "8",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "125",
          "y": "187",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "Undefined"
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none"
    }
  },
  "iw-depth17-barbie-design-play": {
    "viewBox": "0 0 360 470",
    "title": "Design and play",
    "description": "Figure, wardrobe and play are related, without a fixed sequence.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "30",
              "width": "300",
              "height": "80",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "170",
              "width": "300",
              "height": "80",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "350",
              "width": "300",
              "height": "80",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M30 70H15V390H30 M330 70H345V390H330 M30 210H15 M330 210H345"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-family": "inherit",
          "font-size": "26",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "80"
            },
            "children": [
              "Figure"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "220"
            },
            "children": [
              "Wardrobe"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "310"
            },
            "children": [
              "Open possibilities"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "400"
            },
            "children": [
              "Play"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor"
    }
  },
  "iw-depth17-automobile-power-paths": {
    "viewBox": "0 0 360 880",
    "title": "Two power paths",
    "description": "Generic combustion and modern electric propulsion, not historical component layouts.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "65",
              "width": "300",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "165",
              "width": "300",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "265",
              "width": "300",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "365",
              "width": "300",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 125V165 M170 153L180 165L190 153 M180 225V265 M170 253L180 265L190 253 M180 325V365 M170 353L180 365L190 353"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "550",
              "width": "300",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "650",
              "width": "300",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "750",
              "width": "300",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 610V650 M170 638L180 650L190 638 M180 710V750 M170 738L180 750L190 738"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-family": "inherit",
          "font-size": "26",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "40"
            },
            "children": [
              "Combustion"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "105"
            },
            "children": [
              "Fuel + air"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "205"
            },
            "children": [
              "Pistons"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "305"
            },
            "children": [
              "Crank + gears"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "405"
            },
            "children": [
              "Wheels"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "525"
            },
            "children": [
              "Electric"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "590"
            },
            "children": [
              "Battery"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "690"
            },
            "children": [
              "Motor"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "790"
            },
            "children": [
              "Wheels"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor"
    }
  },
  "iw-depth17-airplane-forces": {
    "viewBox": "0 0 360 340",
    "title": "Flight forces",
    "description": "Opposing equal arrows: lift and weight, thrust and drag.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        },
        "children": [
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "170",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 158V68m-9 13 9-13 9 13M180 182v90m-9-13 9 13 9-13"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M168 170H70m13-9-13 9 13 9M192 170h98m-13-9 13 9-13 9"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "40"
            },
            "children": [
              "Lift"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "310"
            },
            "children": [
              "Weight"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "65",
              "y": "145"
            },
            "children": [
              "Drag"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "290",
              "y": "145"
            },
            "children": [
              "Thrust"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360"
    }
  },
  "iw-depth17-hexagram-11": {
    "viewBox": "0 0 360 360",
    "title": "11",
    "description": "Solid below broken; positions ascend.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "56"
            },
            "children": [
              "6"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "108"
            },
            "children": [
              "5"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "160"
            },
            "children": [
              "4"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "212"
            },
            "children": [
              "3"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "264"
            },
            "children": [
              "2"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "316"
            },
            "children": [
              "1"
            ]
          }
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M90 38h90v18H90z M210 38h90v18h-90z M90 90h90v18H90z M210 90h90v18h-90z M90 142h90v18H90z M210 142h90v18h-90z M90 194h210v18H90z M90 246h210v18H90z M90 298h210v18H90z"
        },
        "children": []
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "currentColor"
    }
  },
  "iw-depth17-hexagram-12": {
    "viewBox": "0 0 360 360",
    "title": "12",
    "description": "Broken below solid; positions ascend.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "56"
            },
            "children": [
              "6"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "108"
            },
            "children": [
              "5"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "160"
            },
            "children": [
              "4"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "212"
            },
            "children": [
              "3"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "264"
            },
            "children": [
              "2"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "44",
              "y": "316"
            },
            "children": [
              "1"
            ]
          }
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M90 38h210v18H90z M90 90h210v18H90z M90 142h210v18H90z M90 194h90v18H90z M210 194h90v18h-90z M90 246h90v18H90z M210 246h90v18h-90z M90 298h90v18H90z M210 298h90v18h-90z"
        },
        "children": []
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "currentColor"
    }
  },
  "iw-depth17-systems-astrology-angle": {
    "viewBox": "0 0 360 360",
    "title": "Trine geometry",
    "description": "Two positions separated by 120 degrees.",
    "nodes": [
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "180",
          "r": "110",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M290 180H180L125 84.737",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M220 180A40 40 0 0 0 160 145.359",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "290",
          "cy": "180",
          "r": "6",
          "fill": "currentColor"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "125",
          "cy": "84.737",
          "r": "6",
          "fill": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "188",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "0°"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "72",
          "y": "66",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "120°"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "170",
          "y": "124",
          "fill": "currentColor",
          "font-size": "24"
        },
        "children": [
          "120°"
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none"
    }
  },
  "iw-depth17-systems-kabbalah-ten-attributes": {
    "viewBox": "0 0 360 330",
    "title": "Symbolic connection",
    "description": "Sefirot connect abstract and personal conceptions of one God.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "22",
          "y": "22",
          "width": "316",
          "height": "70",
          "rx": "12",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 92V130M180 200V238",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "22",
          "y": "130",
          "width": "316",
          "height": "70",
          "rx": "12",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "22",
          "y": "238",
          "width": "316",
          "height": "70",
          "rx": "12",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "text-anchor": "middle",
          "font-size": "26"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "66"
            },
            "children": [
              "Abstract view"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "174"
            },
            "children": [
              "Sefirot"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "282"
            },
            "children": [
              "Personal view"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor",
      "font-family": "inherit"
    }
  },
  "iw-depth17-iching-consultation": {
    "viewBox": "0 0 360 380",
    "title": "Six-line structure",
    "description": "Six broken or unbroken lines form one figure. A circle singles out one line.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke-width": "8"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M48 90H240 M48 130H120 M168 130H240 M48 170H240 M48 210H240 M48 250H120 M168 250H240 M48 290H240"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M265 78H285V302H265",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "144",
          "cy": "210",
          "r": "21",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M144 231V326",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "40"
            },
            "children": [
              "Whole figure"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "144",
              "y": "357"
            },
            "children": [
              "One line"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor"
    }
  },
  "iw-depth17-zazen-practice": {
    "viewBox": "0 0 360 320",
    "title": "Soto sitting",
    "description": "Sitting and practice-realization share one enclosure, not successive stages.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "28",
          "y": "30",
          "width": "304",
          "height": "256",
          "rx": "80",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "100"
            },
            "children": [
              "Sitting"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "177"
            },
            "children": [
              "Practice"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "211"
            },
            "children": [
              "realization"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor"
    }
  },
  "iw-depth17-humility-notebook": {
    "viewBox": "0 0 360 280",
    "title": "Evidence notebook",
    "description": "Established behavior and an open cause coexist.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "15",
          "y": "15",
          "width": "330",
          "height": "250",
          "rx": "8",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M30 135H330M35 95H325M35 225H325",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "60"
            },
            "children": [
              "Established behavior"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "190"
            },
            "children": [
              "Cause to check"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor"
    }
  },
  "iw-depth17-forgiveness-promise": {
    "viewBox": "0 0 360 430",
    "title": "Responses",
    "description": "Alternatives; trust separate.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "50",
              "y": "10",
              "width": "260",
              "height": "50",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 60V90H25V280H45M25 130H45M25 205H45"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "45",
              "y": "100",
              "width": "305",
              "height": "50",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "45",
              "y": "175",
              "width": "305",
              "height": "60",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "45",
              "y": "255",
              "width": "305",
              "height": "50",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "350",
              "width": "320",
              "height": "65",
              "rx": "8",
              "stroke-dasharray": "5 7"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "43"
            },
            "children": [
              "Broken confidence"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "198",
              "y": "133"
            },
            "children": [
              "Forgiveness"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "198",
              "y": "200"
            },
            "children": [
              "Non-forgiveness,"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "198",
              "y": "225"
            },
            "children": [
              "no payback"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "198",
              "y": "288"
            },
            "children": [
              "Retribution"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "390"
            },
            "children": [
              "Future trust: separate"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor"
    }
  },
  "iw-depth17-titanic-route": {
    "viewBox": "0 0 360 490",
    "title": "Planned itinerary",
    "description": "Ports in order; New York was not reached.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M38 50v220m-8-12 8 12 8-12"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M38 296v62m-8-12 8 12 8-12",
              "stroke-dasharray": "6 8"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "38",
              "cy": "50",
              "r": "7",
              "fill": "currentColor"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "38",
              "cy": "160",
              "r": "7",
              "fill": "currentColor"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "38",
              "cy": "270",
              "r": "7",
              "fill": "currentColor"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "38",
              "cy": "380",
              "r": "7"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M25 422h310v52H25zM175 422v52"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-family": "inherit",
          "font-size": "24"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "60",
              "y": "58"
            },
            "children": [
              "Southampton"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "60",
              "y": "168"
            },
            "children": [
              "Cherbourg"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "60",
              "y": "278"
            },
            "children": [
              "Queenstown"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "60",
              "y": "388"
            },
            "children": [
              "New York"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "45",
              "y": "456"
            },
            "children": [
              "Passengers"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "215",
              "y": "456"
            },
            "children": [
              "Mail"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360"
    }
  },
  "iw-depth17-tai-chi-sequence": {
    "viewBox": "0 0 360 390",
    "title": "Two study settings",
    "description": "A solo sequence contrasts with partnered study.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "12",
              "y": "12",
              "width": "336",
              "height": "172",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M70 104H290M70 94V114M180 94V114M290 94V114"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "12",
              "y": "204",
              "width": "336",
              "height": "172",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "125",
              "cy": "292",
              "r": "17"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "235",
              "cy": "292",
              "r": "17"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M144 292H216"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "53"
            },
            "children": [
              "Hand form"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "155"
            },
            "children": [
              "Solo sequence"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "245"
            },
            "children": [
              "Push hands"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "351"
            },
            "children": [
              "Partnered study"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none"
    }
  },
  "iw-depth17-rosary-decade": {
    "viewBox": "0 0 360 230",
    "title": "One decade",
    "description": "Ten beads mark ten Hail Marys.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M52 80H308V148H52"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "52",
              "cy": "80",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "116",
              "cy": "80",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "80",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "244",
              "cy": "80",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "308",
              "cy": "80",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "52",
              "cy": "148",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "116",
              "cy": "148",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "148",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "244",
              "cy": "148",
              "r": "12"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "308",
              "cy": "148",
              "r": "12"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "209",
          "fill": "currentColor",
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Ten Hail Marys"
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none"
    }
  },
  "iw-depth17-systems-kybalion-seven-principles": {
    "viewBox": "0 0 360 230",
    "title": "Polarity",
    "description": "Quiet and loud share one scale.",
    "nodes": [
      {
        "tag": "path",
        "attrs": {
          "d": "M35 130H325M35 119V141M180 119V141M325 119V141",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M45 106V96M65 106V90M85 106V84M105 106V78M125 106V72M145 106V66M165 106V60M185 106V54M205 106V48M225 106V42M245 106V36M265 106V30M285 106V24M305 106V18",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "stroke": "none",
          "font-size": "26"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "22",
              "y": "181"
            },
            "children": [
              "Quiet"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "338",
              "y": "181",
              "text-anchor": "end"
            },
            "children": [
              "Loud"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "fill": "none",
      "stroke": "currentColor",
      "font-family": "inherit"
    }
  },
  "iw-original87-depth-rws-reading": {
    "viewBox": "0 0 360 300",
    "title": "Illustrated pips",
    "description": "Number and suit beside a depicted scene.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "300",
          "rx": "14",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "30",
          "width": "310",
          "height": "88",
          "rx": "12",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "82",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Number and suit"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 120 V175",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "25",
          "y": "180",
          "width": "310",
          "height": "88",
          "rx": "12",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "232",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Depicted scene"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit"
    }
  },
  "iw-original87-depth-tarot-queen-of-pentacles-symbol": {
    "viewBox": "0 0 360 340",
    "title": "Attention to a pentacle",
    "description": "Attention points toward a pentacle; conceptual, not card art.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "340",
          "rx": "14",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "46",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Attention"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 64 V110 M170 100 L180 110 L190 100",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "215",
          "r": "75",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 152 L217 266 L120 196 L240 196 L143 266 Z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-linejoin": "round"
        },
        "children": []
      }
    ],
    "attrs": {
      "font-family": "inherit"
    }
  },
  "iw-original87-depth-thoth-magus-relation": {
    "viewBox": "0 0 360 380",
    "title": "Attributed association",
    "description": "Crowley links Magus with Mercury.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "380",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "stroke": "var(--gold)",
          "stroke-width": "2",
          "fill": "none"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "30",
              "width": "300",
              "height": "80",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 110 V122 M180 166 V190 M170 178 L180 190 L190 178"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "30",
              "y": "190",
              "width": "300",
              "height": "80",
              "rx": "8"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "text-anchor": "middle",
          "font-size": "26"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "79"
            },
            "children": [
              "Magus / Atu I"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "154"
            },
            "children": [
              "associated with"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "239"
            },
            "children": [
              "Mercury"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "328"
            },
            "children": [
              "Crowley’s reading"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-original87-depth-marseille-comparison": {
    "viewBox": "0 0 360 360",
    "title": "Number and suit",
    "description": "Shared suit or shared number connects three cards.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "360",
          "rx": "12",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "stroke": "var(--gold)",
          "stroke-width": "2",
          "fill": "none"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "20",
              "width": "320",
              "height": "64",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 84 V130 M180 130 H90 V140 M90 174 V180 M180 130 H270 V230 M270 264 V270"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "180",
              "width": "140",
              "height": "64",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "180",
              "y": "270",
              "width": "160",
              "height": "64",
              "rx": "8"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "61"
            },
            "children": [
              "Two / Cups"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "90",
              "y": "166"
            },
            "children": [
              "Same suit"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "90",
              "y": "221"
            },
            "children": [
              "Ten / Cups"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "270",
              "y": "256"
            },
            "children": [
              "Same number"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "260",
              "y": "311"
            },
            "children": [
              "Two / Batons"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-original87-depth-nde-account": {
    "viewBox": "0 0 360 480",
    "title": "Reading an account",
    "description": "Separate frames distinguish recall, description and meaning; not stages.",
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
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "30",
              "width": "320",
              "height": "100",
              "rx": "12"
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
              "rx": "12"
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
              "rx": "12"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "88"
            },
            "children": [
              "What was recalled?"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "243"
            },
            "children": [
              "How was it described?"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "398"
            },
            "children": [
              "What does it mean?"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-original87-depth-trickster-boundary": {
    "viewBox": "0 0 360 480",
    "title": "Boundary crossing",
    "description": "A curve passes through a boundary opening.",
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
          "d": "M180 105V215M180 285V380",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M35 310C80 310 125 250 180 250S265 190 325 190",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "4"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "64"
            },
            "children": [
              "Boundary"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "430"
            },
            "children": [
              "Crossing"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-original87-depth-chakra-heart-chakra-anahata-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Anahata",
    "description": "Twelve petals; interlacing triangles.",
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
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "ellipse",
            "attrs": {
              "cx": "180",
              "cy": "125",
              "rx": "24",
              "ry": "58",
              "transform": "rotate(0 180 225)"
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
              "transform": "rotate(30 180 225)"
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
              "transform": "rotate(60 180 225)"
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
              "transform": "rotate(90 180 225)"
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
              "transform": "rotate(120 180 225)"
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
              "transform": "rotate(150 180 225)"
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
              "transform": "rotate(180 180 225)"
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
              "transform": "rotate(210 180 225)"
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
              "transform": "rotate(240 180 225)"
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
              "transform": "rotate(270 180 225)"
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
              "transform": "rotate(300 180 225)"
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
              "transform": "rotate(330 180 225)"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "62",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": [
          {
            "tag": "polygon",
            "attrs": {
              "points": "180,177 221.569219382,249 138.430780618,249"
            },
            "children": []
          },
          {
            "tag": "polygon",
            "attrs": {
              "points": "180,273 138.430780618,201 221.569219382,201"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "420",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "12 petals"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "460",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Interlacing triangles"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit"
    }
  },
  "iw-original87-depth-chakra-crown-chakra-sahasrara-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Sahasrara",
    "description": "Downward lotus; schematic petals.",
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
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M180 130 Q55 170 45 310 Q100 270 180 130Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 130 Q80 185 85 335 Q130 270 180 130Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 130 Q120 195 130 355 Q160 275 180 130Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 130 Q155 235 180 365 Q205 235 180 130Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 130 Q240 195 230 355 Q200 275 180 130Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 130 Q280 185 275 335 Q230 270 180 130Z"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 130 Q305 170 315 310 Q260 270 180 130Z"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "130",
          "rx": "44",
          "ry": "13",
          "fill": "var(--bg-surface)",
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
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Downward lotus"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "460",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Schematic petals"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit"
    }
  },
  "iw-original87-depth-chakra-solar-plexus-chakra-manipura-symbol": {
    "viewBox": "0 0 360 480",
    "title": "Manipura",
    "description": "Ten petals; triangle.",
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
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "ellipse",
            "attrs": {
              "cx": "180",
              "cy": "125",
              "rx": "24",
              "ry": "58",
              "transform": "rotate(0 180 225)"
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
              "transform": "rotate(36 180 225)"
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
              "transform": "rotate(72 180 225)"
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
              "transform": "rotate(108 180 225)"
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
              "transform": "rotate(144 180 225)"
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
              "transform": "rotate(180 180 225)"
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
              "transform": "rotate(216 180 225)"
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
              "transform": "rotate(252 180 225)"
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
              "transform": "rotate(288 180 225)"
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
              "transform": "rotate(324 180 225)"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "62",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "polygon",
        "attrs": {
          "points": "180,177 221.569219382,249 138.430780618,249",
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
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "10 petals"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "460",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Fire triangle"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit"
    }
  },
  "iw-original87-depth-enlightenment-contexts": {
    "viewBox": "0 0 360 480",
    "title": "Separate contexts",
    "description": "Two panels; no equivalence asserted.",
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
          "height": "160",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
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
          "font-size": "24"
        },
        "children": [
          "Buddhist context"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "151",
          "text-anchor": "middle",
          "font-size": "30"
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
          "height": "160",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "340",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Vedanta context"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "391",
          "text-anchor": "middle",
          "font-size": "30"
        },
        "children": [
          "Self-knowledge"
        ]
      }
    ],
    "attrs": {
      "fill": "currentColor",
      "font-family": "inherit"
    }
  },
  "iw-next7-democracy-routes": {
    "viewBox": "0 0 360 660",
    "title": "Decision routes",
    "description": "Direct choice or representatives, with accountability returning to participants.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "660",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "38",
              "y": "54",
              "width": "284",
              "height": "66",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "38",
              "y": "168",
              "width": "284",
              "height": "66",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "64",
              "y": "342",
              "width": "284",
              "height": "66",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "64",
              "y": "456",
              "width": "284",
              "height": "66",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "64",
              "y": "570",
              "width": "284",
              "height": "66",
              "rx": "8"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "34"
            },
            "children": [
              "Direct"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "95"
            },
            "children": [
              "Participants"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "209"
            },
            "children": [
              "Collective choice"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "322"
            },
            "children": [
              "Representative"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "206",
              "y": "383"
            },
            "children": [
              "Participants"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "206",
              "y": "497"
            },
            "children": [
              "Representatives"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "206",
              "y": "611"
            },
            "children": [
              "Collective choice"
            ]
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-linejoin": "round"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M180 120V160m-6-8 6 8 6-8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M206 408V448m-6-8 6 8 6-8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M206 522V562m-6-8 6 8 6-8"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M64 489H48V640H8V375H56m-8-6 8 6-8 6"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "32",
          "y": "548",
          "transform": "rotate(-90 32 548)",
          "fill": "currentColor",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Accountability"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next7-monarchy-roles": {
    "viewBox": "0 0 360 560",
    "title": "Constitutional roles",
    "description": "UK and Sweden distinguish office from government.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "width": "360",
          "height": "560",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "88",
              "y": "36"
            },
            "children": [
              "State office"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "272",
              "y": "36"
            },
            "children": [
              "Governing"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "86"
            },
            "children": [
              "UK"
            ]
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "10",
              "y": "110",
              "width": "156",
              "height": "92",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "194",
              "y": "110",
              "width": "156",
              "height": "92",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "10",
              "y": "242",
              "width": "156",
              "height": "92",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "194",
              "y": "242",
              "width": "156",
              "height": "92",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "10",
              "y": "424",
              "width": "156",
              "height": "110",
              "rx": "8"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "194",
              "y": "424",
              "width": "156",
              "height": "110",
              "rx": "8"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "88",
              "y": "163"
            },
            "children": [
              "Speech"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "272",
              "y": "149"
            },
            "children": [
              "Government"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "272",
              "y": "180"
            },
            "children": [
              "writes"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "88",
              "y": "295"
            },
            "children": [
              "Assent"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "272",
              "y": "295"
            },
            "children": [
              "Legislation"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "392"
            },
            "children": [
              "Sweden"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "88",
              "y": "488"
            },
            "children": [
              "Monarch"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "272",
              "y": "456"
            },
            "children": [
              "No political"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "272",
              "y": "487"
            },
            "children": [
              "power for"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "272",
              "y": "518"
            },
            "children": [
              "monarch"
            ]
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3",
          "stroke-linejoin": "round"
        },
        "children": [
          {
            "tag": "path",
            "attrs": {
              "d": "M194 156H172m8-6-8 6 8 6"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M194 288H172m8-6-8 6 8 6"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M166 479H194"
            },
            "children": []
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next7-satori-reference-frame": {
    "viewBox": "0 0 360 560",
    "title": "Boat and shore",
    "description": "One passenger attends first to shore, then boat.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "1",
          "y": "1",
          "width": "358",
          "height": "558",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "20",
          "y": "40",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Attend to shore"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "58",
          "width": "320",
          "height": "178",
          "rx": "10",
          "fill": "none",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M32 170 H328",
          "fill": "none",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M78 152 L94 170 H150 L166 152 Z",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "122",
          "cy": "129",
          "r": "9"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M122 138 V151",
          "stroke": "currentColor",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M300 95 V170 H328 V95 Z",
          "fill": "var(--gold)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M140 129 H280 M280 129 L270 119 M280 129 L270 139",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "36",
          "y": "214"
        },
        "children": [
          "Shore seems moving"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "20",
          "y": "280",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Attend to boat"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "298",
          "width": "320",
          "height": "216",
          "rx": "10",
          "fill": "none",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M32 410 H328",
          "fill": "none",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M78 392 L94 410 H150 L166 392 Z",
          "fill": "var(--gold)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "122",
          "cy": "369",
          "r": "9"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M122 378 V391",
          "stroke": "currentColor",
          "fill": "none"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M300 335 V410 H328 V335 Z",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M140 369 H150 V398 M150 398 L140 388 M150 398 L160 388",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "36",
          "y": "456"
        },
        "children": [
          "Boat moves"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "36",
          "y": "494"
        },
        "children": [
          "Same passenger"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "20",
          "y": "546"
        },
        "children": [
          "Dōgen: Genjōkōan"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "font-size": "24",
      "fill": "currentColor"
    }
  },
  "iw-next7-wisdom-action-reflection": {
    "viewBox": "0 0 360 600",
    "title": "Reflection across action",
    "description": "Three occasions for considering harm.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "1",
          "y": "1",
          "width": "358",
          "height": "598",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "24",
          "y": "40"
        },
        "children": [
          "MN 61"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "62",
          "width": "312",
          "height": "118",
          "rx": "12",
          "fill": "none",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "44",
          "y": "105",
          "fill": "var(--gold)"
        },
        "children": [
          "Before"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "44",
          "y": "148"
        },
        "children": [
          "Consider harm"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 190 V220 M180 220 L170 210 M180 220 L190 210",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "232",
          "width": "312",
          "height": "118",
          "rx": "12",
          "fill": "none",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "44",
          "y": "275",
          "fill": "var(--gold)"
        },
        "children": [
          "During"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "44",
          "y": "318"
        },
        "children": [
          "Reconsider harm"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 360 V390 M180 390 L170 380 M180 390 L190 380",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "402",
          "width": "312",
          "height": "118",
          "rx": "12",
          "fill": "none",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "44",
          "y": "445",
          "fill": "var(--gold)"
        },
        "children": [
          "After"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "44",
          "y": "488"
        },
        "children": [
          "Review harm"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "24",
          "y": "566"
        },
        "children": [
          "Self and others"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor",
      "font-size": "24"
    }
  },
  "iw-next7-divination-comparison": {
    "viewBox": "0 0 360 590",
    "title": "Two consultations",
    "description": "Conceptual associations, not ritual sequences.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "2",
          "y": "2",
          "width": "356",
          "height": "586",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "14",
              "y": "16",
              "width": "332",
              "height": "264",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "14",
              "y": "306",
              "width": "332",
              "height": "264",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 118V148H96V178M180 148H264V178"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M180 408V438H96V468M180 438H264V468"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "text-anchor": "middle",
          "font-family": "inherit",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "55"
            },
            "children": [
              "Early China"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "108"
            },
            "children": [
              "Inquiry"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "96",
              "y": "214"
            },
            "children": [
              "Bone /"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "96",
              "y": "244"
            },
            "children": [
              "shell"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "264",
              "y": "214"
            },
            "children": [
              "Interpreted"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "264",
              "y": "244"
            },
            "children": [
              "cracks"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "345"
            },
            "children": [
              "Yorùbá Ifá"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "398"
            },
            "children": [
              "Inquiry"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "96",
              "y": "504"
            },
            "children": [
              "Implements"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "264",
              "y": "504"
            },
            "children": [
              "Trained"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "264",
              "y": "534"
            },
            "children": [
              "diviner"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "font-size": "24",
      "fill": "currentColor"
    }
  },
  "iw-next7-panpsychism-unity-question": {
    "viewBox": "0 0 360 380",
    "title": "Unity?",
    "description": "Many subjects; one subject?",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "2",
          "y": "2",
          "width": "356",
          "height": "376",
          "rx": "20",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "circle",
            "attrs": {
              "cx": "80",
              "cy": "94",
              "r": "29"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "94",
              "r": "29"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "280",
              "cy": "94",
              "r": "29"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "48",
              "y": "246",
              "width": "264",
              "height": "92",
              "rx": "38",
              "stroke-dasharray": "8 7"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor"
        },
        "children": [
          {
            "tag": "circle",
            "attrs": {
              "cx": "80",
              "cy": "94",
              "r": "5"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "180",
              "cy": "94",
              "r": "5"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "280",
              "cy": "94",
              "r": "5"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "text-anchor": "middle",
          "fill": "currentColor",
          "font-family": "inherit",
          "font-size": "26"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "46"
            },
            "children": [
              "Many subjects"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "303"
            },
            "children": [
              "One subject?"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "205",
              "fill": "var(--gold)",
              "font-size": "40"
            },
            "children": [
              "?"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit"
    }
  },
  "iw-next7-relic-container-setting": {
    "viewBox": "0 0 360 440",
    "title": "Bodily relic, container, setting",
    "description": "Bodily example: remains, container, and shrine distinguished.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "2",
          "y": "2",
          "width": "356",
          "height": "436",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "24",
              "width": "320",
              "height": "112",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "164",
              "width": "320",
              "height": "112",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "20",
              "y": "304",
              "width": "320",
              "height": "112",
              "rx": "12"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "67"
            },
            "children": [
              "Bodily relic"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "107"
            },
            "children": [
              "Remains"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "207"
            },
            "children": [
              "Reliquary"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "247"
            },
            "children": [
              "Container"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "347"
            },
            "children": [
              "Setting"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "387"
            },
            "children": [
              "Shrine"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "font-size": "24"
    }
  },
  "iw-next4-coalition-membership-support": {
    "viewBox": "0 0 360 420",
    "title": "Government and support",
    "description": "Two governing parties; separate support.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "396",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "32",
          "y": "36",
          "width": "296",
          "height": "148",
          "rx": "10",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "74",
          "text-anchor": "middle"
        },
        "children": [
          "Government"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "48",
          "y": "100",
          "width": "120",
          "height": "60",
          "rx": "6",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "192",
          "y": "100",
          "width": "120",
          "height": "60",
          "rx": "6",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "108",
          "y": "138",
          "text-anchor": "middle"
        },
        "children": [
          "Party A"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "252",
          "y": "138",
          "text-anchor": "middle"
        },
        "children": [
          "Party B"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M64 346 H24 V202 H180 V190 M172 200 L180 190 L188 200",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "48",
          "y": "218",
          "width": "264",
          "height": "70",
          "rx": "6",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "245",
          "text-anchor": "middle"
        },
        "children": [
          "Confidence"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "275",
          "text-anchor": "middle"
        },
        "children": [
          "and supply"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "64",
          "y": "314",
          "width": "232",
          "height": "64",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "354",
          "text-anchor": "middle"
        },
        "children": [
          "Outside party"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "font-size": "24",
      "fill": "var(--text-primary)"
    }
  },
  "iw-next4-oligarchy-restricted-selection": {
    "viewBox": "0 0 360 430",
    "title": "Restricted selection",
    "description": "Illustrative groups, not population measurements.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "406",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "52",
          "text-anchor": "middle"
        },
        "children": [
          "Eligibility"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "36",
          "y": "78",
          "width": "288",
          "height": "152",
          "rx": "10",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "113",
          "text-anchor": "middle"
        },
        "children": [
          "Inhabitants"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "58",
          "y": "136",
          "width": "244",
          "height": "70",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "179",
          "text-anchor": "middle"
        },
        "children": [
          "Eligible group"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 206 V244 H36 V324 H180 V340 M172 330 L180 340 L188 330",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "198",
          "y": "278",
          "text-anchor": "middle"
        },
        "children": [
          "Office selection"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "60",
          "y": "344",
          "width": "240",
          "height": "54",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "379",
          "text-anchor": "middle"
        },
        "children": [
          "Officeholders"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "font-size": "24",
      "fill": "var(--text-primary)"
    }
  },
  "iw-next4-buddha-nature-lenses": {
    "viewBox": "0 0 360 430",
    "title": "Two readings",
    "description": "Concealment beside all-are; not stages.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "8",
          "y": "8",
          "width": "344",
          "height": "414",
          "rx": "16",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "24",
          "width": "312",
          "height": "178",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "60",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Tibetan authors"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "66",
          "y": "80",
          "width": "228",
          "height": "104",
          "rx": "38",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "109",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Husk"
        ]
      },
      {
        "tag": "ellipse",
        "attrs": {
          "cx": "180",
          "cy": "151",
          "rx": "62",
          "ry": "24",
          "fill": "var(--gold)"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "159",
          "text-anchor": "middle",
          "fill": "var(--bg-surface)"
        },
        "children": [
          "Grain"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "226",
          "width": "312",
          "height": "178",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "267",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Sugawara"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "58",
          "y": "292",
          "width": "244",
          "height": "82",
          "rx": "8",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "341",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "All are"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "font-size": "24"
    }
  },
  "iw-next4-altruism-questions": {
    "viewBox": "0 0 360 430",
    "title": "Different definitions",
    "description": "Motives and reproductive fitness, without a shared scale.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "8",
          "y": "8",
          "width": "344",
          "height": "414",
          "rx": "16",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "24",
          "width": "312",
          "height": "158",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "68",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Motive"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "54",
          "y1": "89",
          "x2": "306",
          "y2": "89",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "133",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Another’s good"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "206",
          "width": "312",
          "height": "198",
          "rx": "12",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "249",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Reproductive fitness"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "54",
          "y1": "270",
          "x2": "306",
          "y2": "270",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "315",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Recipient: benefit"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "365",
          "text-anchor": "middle",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Actor: cost"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "font-size": "24"
    }
  },
  "iw-next5-dictatorship-competition": {
    "viewBox": "0 0 360 460",
    "title": "Ballots and competition",
    "description": "A ballot procedure does not establish free and fair competition.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "0",
          "y": "0",
          "width": "360",
          "height": "460",
          "rx": "16",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "font-family": "inherit",
          "font-size": "24",
          "fill": "var(--text-primary)",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "24",
              "y": "32",
              "width": "312",
              "height": "140",
              "rx": "12",
              "fill": "none",
              "stroke": "currentColor",
              "stroke-width": "2"
            },
            "children": []
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "77"
            },
            "children": [
              "Procedure"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "127"
            },
            "children": [
              "Multiparty ballot"
            ]
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M 138 219 H 222 M 138 239 H 222 M 200 202 L 160 256",
              "fill": "none",
              "stroke": "var(--gold)",
              "stroke-width": "4"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "24",
              "y": "296",
              "width": "312",
              "height": "140",
              "rx": "12",
              "fill": "none",
              "stroke": "currentColor",
              "stroke-width": "2"
            },
            "children": []
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "341"
            },
            "children": [
              "Conditions"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "391"
            },
            "children": [
              "Free and fair?"
            ]
          }
        ]
      }
    ]
  },
  "iw-next5-theocracy-authority": {
    "viewBox": "0 0 360 520",
    "title": "Authority questions",
    "description": "Separate a claim, its interpreter, and a governing office.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "0",
          "y": "0",
          "width": "360",
          "height": "520",
          "rx": "16",
          "fill": "var(--bg-surface)"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "font-family": "inherit",
          "font-size": "26",
          "fill": "var(--text-primary)",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "24",
              "y": "24",
              "width": "312",
              "height": "112",
              "rx": "12",
              "fill": "none",
              "stroke": "currentColor",
              "stroke-width": "2"
            },
            "children": []
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "69"
            },
            "children": [
              "Claim"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "108"
            },
            "children": [
              "What authority?"
            ]
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M 180 145 V 181 M 171 171 L 180 181 L 189 171",
              "fill": "none",
              "stroke": "var(--gold)",
              "stroke-width": "3"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "24",
              "y": "192",
              "width": "312",
              "height": "112",
              "rx": "12",
              "fill": "none",
              "stroke": "currentColor",
              "stroke-width": "2"
            },
            "children": []
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "237"
            },
            "children": [
              "Interpreter"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "276"
            },
            "children": [
              "Whose reading?"
            ]
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M 180 313 V 349 M 171 339 L 180 349 L 189 339",
              "fill": "none",
              "stroke": "var(--gold)",
              "stroke-width": "3"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "24",
              "y": "360",
              "width": "312",
              "height": "136",
              "rx": "12",
              "fill": "none",
              "stroke": "currentColor",
              "stroke-width": "2"
            },
            "children": []
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "414"
            },
            "children": [
              "State office"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "461"
            },
            "children": [
              "Who decides?"
            ]
          }
        ]
      }
    ]
  },
  "iw-next5-golden-rule-consultation": {
    "viewBox": "0 0 360 470",
    "title": "Check, then ask",
    "description": "Editorial application: a personal preference is checked through consultation before acting.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "10",
          "y": "10",
          "width": "340",
          "height": "450",
          "rx": "20",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "40",
          "width": "300",
          "height": "130",
          "rx": "12",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "82",
          "text-anchor": "middle",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "1. My preference"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "126",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Public praise?"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 170 V220 M170 208 L180 220 L190 208",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "222",
          "width": "300",
          "height": "130",
          "rx": "12",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "264",
          "text-anchor": "middle",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "2. Ask them"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "308",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Public or private?"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 352 V398 M170 386 L180 398 L190 386",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "434",
          "text-anchor": "middle",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Adapt the thanks"
        ]
      }
    ],
    "attrs": {
      "fill": "none"
    }
  },
  "iw-next5-patient-project-review": {
    "viewBox": "0 0 360 540",
    "title": "Wait, act, review",
    "description": "Editorial options for the booklet: await replies, proofread, review limits.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "10",
          "y": "10",
          "width": "340",
          "height": "520",
          "rx": "20",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "34",
          "width": "300",
          "height": "122",
          "rx": "12",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "77",
          "text-anchor": "middle",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "External wait"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "122",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Await approvals"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 156 V211 M170 199 L180 211 L190 199",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "213",
          "width": "300",
          "height": "122",
          "rx": "12",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "256",
          "text-anchor": "middle",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Available step"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "301",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Proofread pages"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 335 V390 M170 378 L180 390 L190 378",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "30",
          "y": "392",
          "width": "300",
          "height": "112",
          "rx": "12",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "434",
          "text-anchor": "middle",
          "font-size": "26",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Review limits"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "476",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "var(--text-primary)"
        },
        "children": [
          "Time • permission"
        ]
      }
    ],
    "attrs": {
      "fill": "none"
    }
  },
  "iw-next5-tonglen-two-intentions": {
    "viewBox": "0 0 360 520",
    "title": "Giving and taking",
    "description": "Two panels show taking suffering and giving well-being in imagination.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "16",
          "width": "320",
          "height": "196",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "308",
          "width": "320",
          "height": "196",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "g",
        "attrs": {
          "font-family": "inherit",
          "font-size": "24",
          "text-anchor": "middle",
          "fill": "currentColor"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "62"
            },
            "children": [
              "Taking"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "106"
            },
            "children": [
              "Compassion"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "148"
            },
            "children": [
              "Imagine taking on"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "181"
            },
            "children": [
              "others’ suffering"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "269"
            },
            "children": [
              "Imagined practice"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "354"
            },
            "children": [
              "Giving"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "398"
            },
            "children": [
              "Love"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "440"
            },
            "children": [
              "Imagine giving"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "477"
            },
            "children": [
              "well-being"
            ]
          }
        ]
      }
    ],
    "attrs": {
      "width": "360",
      "height": "520"
    }
  },
  "iw-next4b-capitalism-workshop": {
    "viewBox": "0 0 360 490",
    "title": "Workshop roles",
    "description": "Invented example: Mira supplies the kiln and chooses investment. Jo supplies labor for wages.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "466",
          "rx": "16",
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
          "y": "56",
          "text-anchor": "middle",
          "font-size": "28"
        },
        "children": [
          "Invented workshop"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "36",
          "y": "84",
          "width": "288",
          "height": "122",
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
          "y": "119",
          "text-anchor": "middle",
          "font-size": "26"
        },
        "children": [
          "Mira: kiln"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "155",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Investment choice"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "188",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Second kiln"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 207 L180 250 M171 239 L180 250 L189 239",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "36",
          "y": "263",
          "width": "288",
          "height": "85",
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
          "y": "298",
          "text-anchor": "middle",
          "font-size": "26"
        },
        "children": [
          "Jo: bowl-making"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "331",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Fixed wage"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "402",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Asset ≠ labor"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "440",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Different roles"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next4b-socialism-member-vote": {
    "viewBox": "0 0 360 430",
    "title": "Member ballot",
    "description": "Invented six-member cooperative: four votes for option A, two for B. Equal member votes.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "12",
          "y": "12",
          "width": "336",
          "height": "406",
          "rx": "16",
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
          "y": "56",
          "text-anchor": "middle",
          "font-size": "28"
        },
        "children": [
          "Invented ballot"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "98",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "One member, one vote"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "40",
          "y": "157",
          "font-size": "26"
        },
        "children": [
          "A"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "110",
          "cy": "147",
          "r": "16",
          "fill": "var(--gold)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "170",
          "cy": "147",
          "r": "16",
          "fill": "var(--gold)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "230",
          "cy": "147",
          "r": "16",
          "fill": "var(--gold)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "290",
          "cy": "147",
          "r": "16",
          "fill": "var(--gold)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "40",
          "y": "227",
          "font-size": "26"
        },
        "children": [
          "B"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "110",
          "cy": "217",
          "r": "16",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "170",
          "cy": "217",
          "r": "16",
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
          "y": "287",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "A: reserve 12"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "329",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "B: reserve 6"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "366",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Distribute 6"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "401",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Result: 4 to 2"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next4b-honest-three-replies": {
    "viewBox": "0 0 360 610",
    "title": "Three replies",
    "description": "Fictional replies; not a lie detector.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "8",
          "y": "8",
          "width": "344",
          "height": "594",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "28",
          "width": "312",
          "height": "132",
          "rx": "12",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "42",
          "y": "68",
          "font-size": "27"
        },
        "children": [
          "Accurate update"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "42",
          "y": "117",
          "font-size": "24"
        },
        "children": [
          "Printing has stopped."
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "182",
          "width": "312",
          "height": "132",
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
          "x": "42",
          "y": "222",
          "font-size": "27"
        },
        "children": [
          "Private boundary"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "42",
          "y": "271",
          "font-size": "24"
        },
        "children": [
          "Appointment is private."
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "24",
          "y": "336",
          "width": "312",
          "height": "246",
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
          "x": "42",
          "y": "379",
          "font-size": "25"
        },
        "children": [
          "Misleading implication"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "42",
          "y": "426",
          "font-size": "24"
        },
        "children": [
          "Sent at noon."
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 445 L180 480 M172 472 L180 480 L188 472",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "42",
          "y": "522",
          "font-size": "24"
        },
        "children": [
          "May suggest: on track"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next4b-fair-twelve-hours": {
    "viewBox": "0 0 360 490",
    "title": "Three allocations",
    "description": "Invented workshop, twelve hours. Each row totals twelve.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "8",
          "y": "8",
          "width": "344",
          "height": "474",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "120",
          "y": "58",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Ada"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "210",
          "y": "58",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Bo"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "58",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Cy"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M24 78 H336 M24 208 H336 M24 338 H336",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "112",
          "font-size": "24"
        },
        "children": [
          "Equal"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "120",
          "y": "172",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "4"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "210",
          "y": "172",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "4"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "172",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "4"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "242",
          "font-size": "24"
        },
        "children": [
          "Need"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "120",
          "y": "302",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "8"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "210",
          "y": "302",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "3"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "302",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "1"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "28",
          "y": "372",
          "font-size": "24"
        },
        "children": [
          "Contribution"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "120",
          "y": "432",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "2"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "210",
          "y": "432",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "4"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "300",
          "y": "432",
          "text-anchor": "middle",
          "font-size": "32"
        },
        "children": [
          "6"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next4c-communism-allocation": {
    "viewBox": "0 0 360 400",
    "title": "Before household shares",
    "description": "Marx places common deductions before individual consumption.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "2",
          "y": "2",
          "width": "356",
          "height": "396",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "60",
          "y": "28",
          "width": "240",
          "height": "70",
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
          "font-size": "26"
        },
        "children": [
          "Product"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M180 98 V138 M180 138 H90 V187 M180 138 H270 V277",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M82 175 L90 187 L98 175 M262 265 L270 277 L278 265",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "194",
          "width": "205",
          "height": "65",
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
          "x": "122",
          "y": "235",
          "text-anchor": "middle",
          "font-size": "25"
        },
        "children": [
          "Common uses"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "105",
          "y": "285",
          "width": "235",
          "height": "70",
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
          "x": "222",
          "y": "329",
          "text-anchor": "middle",
          "font-size": "25"
        },
        "children": [
          "Individual share"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next4c-assembly-stations": {
    "viewBox": "0 0 360 580",
    "title": "Assembly stations",
    "description": "Parts enter each station; work moves downward.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "2",
          "y": "2",
          "width": "356",
          "height": "576",
          "rx": "16",
          "fill": "var(--bg-surface)",
          "stroke": "var(--text-primary)",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "20",
          "y": "46",
          "font-size": "24"
        },
        "children": [
          "Parts"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "210",
          "y": "46",
          "font-size": "24"
        },
        "children": [
          "Work"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M255 60 V89 M255 176 V229 M255 316 V369 M255 456 V505",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M247 77 L255 89 L263 77 M247 217 L255 229 L263 217 M247 357 L255 369 L263 357 M247 493 L255 505 L263 493",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "175",
          "y": "96",
          "width": "160",
          "height": "80",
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
          "x": "175",
          "y": "236",
          "width": "160",
          "height": "80",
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
          "x": "175",
          "y": "376",
          "width": "160",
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
          "x": "255",
          "y": "145",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Station A"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "255",
          "y": "285",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Station B"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "255",
          "y": "425",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Station C"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "58",
          "cy": "136",
          "r": "18",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "40",
          "y": "258",
          "width": "36",
          "height": "36",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M40 434 L58 398 L76 434 Z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M90 136 H165 M90 276 H165 M90 416 H165",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M153 128 L165 136 L153 144 M153 268 L165 276 L153 284 M153 408 L165 416 L153 424",
          "fill": "none",
          "stroke": "var(--text-primary)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "255",
          "y": "544",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Output"
        ]
      }
    ],
    "attrs": {
      "font-family": "inherit",
      "fill": "currentColor"
    }
  },
  "iw-next4c-nirbija-textual-contrast": {
    "viewBox": "0 0 360 410",
    "title": "Closing sutras",
    "description": "Seeded, counteracting impression, even that restrained.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "1",
          "y": "1",
          "width": "358",
          "height": "408",
          "rx": "18",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M28 40 L18 40 L18 370 L28 370",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "38",
          "y": "24",
          "width": "302",
          "height": "100",
          "rx": "10",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "58",
          "y": "62",
          "font-size": "24"
        },
        "children": [
          "I.46"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "58",
          "y": "99",
          "font-size": "24"
        },
        "children": [
          "Seeded"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "38",
          "y": "154",
          "width": "302",
          "height": "100",
          "rx": "10",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "58",
          "y": "192",
          "font-size": "24"
        },
        "children": [
          "I.50"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "58",
          "y": "229",
          "font-size": "24"
        },
        "children": [
          "Counter-impression"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "38",
          "y": "284",
          "width": "302",
          "height": "100",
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
          "x": "58",
          "y": "322",
          "font-size": "24"
        },
        "children": [
          "I.51"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "58",
          "y": "359",
          "font-size": "24"
        },
        "children": [
          "Even that restrained"
        ]
      }
    ],
    "attrs": {
      "fill": "var(--text-primary)"
    }
  },
  "iw-next4c-satva-cooperating-lamp": {
    "viewBox": "0 0 360 400",
    "title": "Cooperating lamp",
    "description": "Components cooperate without individual guna assignments.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "1",
          "y": "1",
          "width": "358",
          "height": "398",
          "rx": "18",
          "fill": "var(--bg-surface)",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "42",
          "text-anchor": "middle",
          "font-size": "24"
        },
        "children": [
          "Cooperation"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M154 190 C127 160 146 124 171 92 C167 127 203 143 188 174 C181 187 169 195 154 190 Z",
          "fill": "none",
          "stroke": "var(--gold)",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M165 220 Q165 199 157 184",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "7",
          "stroke-linecap": "round"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M78 220 L252 220 Q249 300 165 300 Q81 300 78 220 Z",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "3"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M92 244 L238 244",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2",
          "stroke-dasharray": "8 6"
        },
        "children": []
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M192 148 L221 148",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "231",
          "y": "156",
          "font-size": "24"
        },
        "children": [
          "Flame"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M170 201 L221 201",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "231",
          "y": "209",
          "font-size": "24"
        },
        "children": [
          "Wick"
        ]
      },
      {
        "tag": "path",
        "attrs": {
          "d": "M189 263 L252 314",
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "261",
          "y": "338",
          "font-size": "24"
        },
        "children": [
          "Oil"
        ]
      }
    ],
    "attrs": {
      "fill": "var(--text-primary)"
    }
  }
}
