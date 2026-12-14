import type { Diagram } from './article-diagrams-data'
export const rollingDiagrams: Readonly<Record<string,Diagram>> = {
  "iw-iw-desire-examples": {
    "viewBox": "0 0 360 460",
    "title": "Desire",
    "description": "Examples of wanting: comfort, connection and discovery.",
    "nodes": [
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "80",
          "r": "61",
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
          "y": "88",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Comfort"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "225",
          "r": "61",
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
          "y": "233",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Connection"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "370",
          "r": "61",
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
          "y": "378",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Discovery"
        ]
      }
    ]
  },
  "iw-iw-positive-emotion-variety": {
    "viewBox": "0 0 360 440",
    "title": "Positive emotions",
    "description": "Distinct pleasant experiences: joy, interest and contentment.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "55",
          "y": "20",
          "width": "250",
          "height": "110",
          "rx": "25",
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
          "y": "83",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Joy"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "55",
          "y": "165",
          "width": "250",
          "height": "110",
          "rx": "25",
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
          "y": "228",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Interest"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "55",
          "y": "310",
          "width": "250",
          "height": "110",
          "rx": "25",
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
          "y": "373",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          "Contentment"
        ]
      }
    ]
  },
  "iw-metta-open-field": {
    "viewBox": "0 0 640 360",
    "title": "An open field",
    "description": "A small open circle sits among wider arcs that extend outward.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-linecap": "round"
        },
        "children": [
          {
            "tag": "circle",
            "attrs": {
              "cx": "320",
              "cy": "180",
              "r": "18",
              "stroke-width": "3"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M267 156a59 59 0 0 1 96-17 M373 204a59 59 0 0 1-96 17",
              "stroke-width": "2.7",
              "opacity": ".85"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M222 145a105 105 0 0 1 162-49 M418 215a105 105 0 0 1-162 49",
              "stroke-width": "2.4",
              "opacity": ".68"
            },
            "children": []
          },
          {
            "tag": "path",
            "attrs": {
              "d": "M176 135a151 151 0 0 1 211-89 M464 225a151 151 0 0 1-211 89",
              "stroke-width": "2.1",
              "opacity": ".52"
            },
            "children": []
          }
        ]
      }
    ]
  },
  "iw-hexagram-1-360": {
    "viewBox": "0 0 360 330",
    "title": "Hexagram 1 lines",
    "description": "Six solid horizontal lines, numbered one at the bottom through six at the top.",
    "nodes": [
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "282",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "1"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "274",
          "x2": "320",
          "y2": "274",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "237",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "2"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "229",
          "x2": "320",
          "y2": "229",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "192",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "3"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "184",
          "x2": "320",
          "y2": "184",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "147",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "4"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "139",
          "x2": "320",
          "y2": "139",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "102",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "5"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "94",
          "x2": "320",
          "y2": "94",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "57",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "6"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "49",
          "x2": "320",
          "y2": "49",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "80",
          "y": "322",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "1 = bottom"
        ]
      }
    ]
  },
  "iw-hexagram-2-360": {
    "viewBox": "0 0 360 330",
    "title": "Hexagram 2 lines",
    "description": "Six broken horizontal lines, numbered one at the bottom through six at the top.",
    "nodes": [
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "282",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "1"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "274",
          "x2": "181",
          "y2": "274",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "219",
          "y1": "274",
          "x2": "320",
          "y2": "274",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "237",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "2"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "229",
          "x2": "181",
          "y2": "229",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "219",
          "y1": "229",
          "x2": "320",
          "y2": "229",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "192",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "3"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "184",
          "x2": "181",
          "y2": "184",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "219",
          "y1": "184",
          "x2": "320",
          "y2": "184",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "147",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "4"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "139",
          "x2": "181",
          "y2": "139",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "219",
          "y1": "139",
          "x2": "320",
          "y2": "139",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "102",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "5"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "94",
          "x2": "181",
          "y2": "94",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "219",
          "y1": "94",
          "x2": "320",
          "y2": "94",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "25",
          "y": "57",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "6"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "80",
          "y1": "49",
          "x2": "181",
          "y2": "49",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "219",
          "y1": "49",
          "x2": "320",
          "y2": "49",
          "stroke": "currentColor",
          "stroke-width": "10"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "80",
          "y": "322",
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          "1 = bottom"
        ]
      }
    ]
  },
  "iw-systems-gene-keys-three-terms": {
    "viewBox": "0 0 360 440",
    "title": "Three terms for contemplation",
    "description": "Three equal panels, labeled Shadow, Gift, Siddhi.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "30",
          "width": "320",
          "height": "100",
          "rx": "16",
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
          "y": "88",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Shadow"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "165",
          "width": "320",
          "height": "100",
          "rx": "16",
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
          "y": "223",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Gift"
        ]
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "300",
          "width": "320",
          "height": "100",
          "rx": "16",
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
          "y": "358",
          "text-anchor": "middle",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Siddhi"
        ]
      }
    ]
  },
  "iw-systems-qhd-language-reflection": {
    "viewBox": "0 0 360 440",
    "title": "Two names in one comparison",
    "description": "Two panels pair Reflector in traditional Human Design with Calibrator in Quantum Human Design.",
    "nodes": [
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "25",
          "width": "320",
          "height": "155",
          "rx": "16",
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
          "y": "83",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Reflector"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "135",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Traditional HD"
        ]
      },
      {
        "tag": "line",
        "attrs": {
          "x1": "180",
          "y1": "180",
          "x2": "180",
          "y2": "240",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "rect",
        "attrs": {
          "x": "20",
          "y": "240",
          "width": "320",
          "height": "155",
          "rx": "16",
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
          "y": "298",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Calibrator"
        ]
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "350",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Quantum HD"
        ]
      }
    ]
  },
  "iw-systems-zen-hd-observation": {
    "viewBox": "0 0 360 440",
    "title": "Two kinds of center notation",
    "description": "One abstract node is tinted and labeled Defined. Another outlined node is labeled Undefined.",
    "nodes": [
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "105",
          "r": "70",
          "fill": "var(--gold)",
          "fill-opacity": "0.22",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": []
      },
      {
        "tag": "text",
        "attrs": {
          "x": "180",
          "y": "113",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Defined"
        ]
      },
      {
        "tag": "circle",
        "attrs": {
          "cx": "180",
          "cy": "310",
          "r": "70",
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
          "y": "318",
          "text-anchor": "middle",
          "font-size": "24",
          "fill": "currentColor"
        },
        "children": [
          "Undefined"
        ]
      }
    ]
  },
  "iw-objects-rapa-nui-context": {
    "viewBox": "0 0 360 450",
    "title": "Easter Island Statues",
    "description": "Conceptual sequence of quarry, carving, ahu, and care.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "rect",
            "attrs": {
              "x": "32",
              "y": "20",
              "width": "296",
              "height": "70",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "32",
              "y": "130",
              "width": "296",
              "height": "70",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "32",
              "y": "240",
              "width": "296",
              "height": "70",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "rect",
            "attrs": {
              "x": "32",
              "y": "350",
              "width": "296",
              "height": "70",
              "rx": "12"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "180",
              "y1": "90",
              "x2": "180",
              "y2": "130"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "180",
              "y1": "200",
              "x2": "180",
              "y2": "240"
            },
            "children": []
          },
          {
            "tag": "line",
            "attrs": {
              "x1": "180",
              "y1": "310",
              "x2": "180",
              "y2": "350"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24",
          "text-anchor": "middle"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "64"
            },
            "children": [
              "Quarry"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "174"
            },
            "children": [
              "Carving"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "284"
            },
            "children": [
              "Ahu"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "180",
              "y": "394"
            },
            "children": [
              "Care"
            ]
          }
        ]
      }
    ]
  },
  "iw-objects-barbie-history": {
    "viewBox": "0 0 360 400",
    "title": "Barbie Doll",
    "description": "Three collection records: a 1958 trade catalog, a 1959 doll, and a 2019 Fashionista object.",
    "nodes": [
      {
        "tag": "g",
        "attrs": {
          "fill": "none",
          "stroke": "currentColor",
          "stroke-width": "2"
        },
        "children": [
          {
            "tag": "line",
            "attrs": {
              "x1": "48",
              "y1": "65",
              "x2": "48",
              "y2": "305"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "48",
              "cy": "65",
              "r": "7"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "48",
              "cy": "185",
              "r": "7"
            },
            "children": []
          },
          {
            "tag": "circle",
            "attrs": {
              "cx": "48",
              "cy": "305",
              "r": "7"
            },
            "children": []
          }
        ]
      },
      {
        "tag": "g",
        "attrs": {
          "fill": "currentColor",
          "font-family": "Spectral, Georgia, serif",
          "font-size": "24"
        },
        "children": [
          {
            "tag": "text",
            "attrs": {
              "x": "78",
              "y": "62"
            },
            "children": [
              "1958"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "78",
              "y": "94"
            },
            "children": [
              "Trade catalog"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "78",
              "y": "182"
            },
            "children": [
              "1959"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "78",
              "y": "214"
            },
            "children": [
              "Doll record"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "78",
              "y": "302"
            },
            "children": [
              "2019"
            ]
          },
          {
            "tag": "text",
            "attrs": {
              "x": "78",
              "y": "334"
            },
            "children": [
              "Fashionista record"
            ]
          }
        ]
      }
    ]
  }
}
