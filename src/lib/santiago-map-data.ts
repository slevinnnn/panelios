export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface LineSegment2D {
  readonly from: Point2D;
  readonly to: Point2D;
}

export interface SantiagoCommunePolygon {
  readonly id: string;
  readonly name: string;
  readonly polygon: readonly Point2D[];
  readonly pathD: string;
  readonly x: number;
  readonly y: number;
  readonly clearance: number;
  readonly maxRadius: number;
}

export const MAP_VIEWBOX_WIDTH = 1000;
export const MAP_VIEWBOX_HEIGHT = 820;
export const RESTING_NODE_RADIUS_SVG = 3.8;
export const SANTIAGO_COMMUNE_COUNT = 37;

const DEFAULT_DOT_SPACING_SVG = 15;
const DEFAULT_WAVE_PADDING_SVG = 6;
const SQRT2 = Math.SQRT2;

/**
 * Diccionario de vértices topológicos compartidos digitalizados 1:1 desde la
 * cartografía de referencia de las 37 comunas de Santiago (norte arriba,
 * relación de aspecto 1:1 proyectada proporcionalmente en viewBox 1000×820).
 * Al referenciar los mismos índices en fronteras adyacentes se garantiza
 * cero grietas y cero solapamientos entre polígonos comunales vecinos.
 */
const SHARED_VERTICES: readonly (readonly [number, number])[] = [
  [375.3, 101.2], [375.3, 109.1], [378.3, 113.1], [376.3, 118.0], [380.2, 123.0], [381.2, 134.8],
  [362.4, 136.8], [365.4, 152.7], [371.3, 164.5], [370.3, 169.5], [369.3, 172.4], [363.4, 171.5],
  [358.5, 175.4], [351.5, 174.4], [340.6, 191.3], [328.8, 190.3], [322.8, 196.2], [316.9, 197.2],
  [312.9, 193.2], [301.1, 193.2], [293.1, 197.2], [287.2, 190.3], [271.4, 191.3], [254.5, 177.4],
  [233.7, 159.6], [227.8, 150.7], [244.6, 135.8], [245.6, 119.0], [253.5, 118.0], [261.5, 98.2],
  [284.2, 88.3], [288.2, 102.2], [293.1, 105.1], [294.1, 91.3], [308.0, 91.3], [308.0, 99.2],
  [317.9, 98.2], [317.9, 94.3], [320.8, 94.3], [319.9, 90.3], [291.2, 49.7], [329.8, 40.8],
  [332.7, 23.0], [346.6, 24.0], [355.5, 30.9], [368.4, 28.9], [374.3, 34.9], [386.2, 37.8],
  [387.2, 48.7], [395.1, 54.7], [393.1, 65.6], [396.1, 75.4], [387.2, 79.4], [541.6, 176.4],
  [546.5, 181.4], [546.5, 188.3], [537.6, 193.2], [533.7, 201.2], [522.8, 210.1], [498.0, 197.2],
  [469.3, 171.5], [442.6, 159.6], [403.0, 140.8], [379.2, 101.2], [408.9, 75.4], [419.8, 75.4],
  [427.7, 87.3], [423.8, 102.2], [435.7, 105.1], [435.7, 111.1], [448.5, 116.0], [444.6, 127.9],
  [450.5, 130.9], [449.5, 140.8], [456.4, 143.7], [459.4, 137.8], [466.3, 136.8], [473.3, 123.0],
  [488.1, 121.0], [493.1, 128.9], [491.1, 148.7], [509.9, 156.6], [520.8, 147.7], [529.7, 147.7],
  [529.7, 152.7], [523.8, 159.6], [535.6, 161.6], [535.6, 168.5], [530.7, 170.5], [783.1, 135.8],
  [751.4, 133.8], [727.7, 146.7], [700.9, 152.7], [696.0, 145.7], [657.4, 147.7], [623.7, 120.0],
  [609.9, 120.0], [602.9, 113.1], [593.0, 116.0], [591.1, 106.1], [601.0, 99.2], [599.0, 90.3],
  [611.8, 83.4], [608.9, 75.4], [608.9, 68.5], [611.8, 65.6], [623.7, 58.6], [628.7, 58.6],
  [631.6, 69.5], [637.6, 67.5], [637.6, 60.6], [640.6, 57.6], [624.7, 44.8], [623.7, 31.9],
  [635.6, 31.9], [637.6, 27.9], [643.5, 27.9], [642.5, 34.9], [650.4, 38.8], [657.4, 31.9],
  [658.4, 26.0], [689.1, 22.0], [695.0, 22.0], [742.5, 45.8], [782.1, 35.9], [786.1, 35.9],
  [799.9, 45.8], [809.8, 39.8], [875.1, 82.4], [863.3, 104.2], [831.6, 109.1], [830.6, 122.0],
  [824.7, 123.9], [821.7, 129.9], [803.9, 144.7], [798.9, 135.8], [789.0, 133.8], [689.1, 159.6],
  [673.2, 177.4], [665.3, 181.4], [580.2, 220.9], [557.4, 229.9], [540.6, 232.8], [523.8, 230.8],
  [526.7, 218.0], [543.6, 157.6], [550.5, 151.7], [547.5, 125.9], [561.4, 112.1], [575.2, 110.1],
  [579.2, 102.2], [782.1, 144.7], [776.2, 147.7], [771.2, 156.6], [771.2, 163.5], [781.1, 175.4],
  [782.1, 186.3], [800.9, 199.2], [826.6, 204.1], [830.6, 211.1], [831.6, 252.6], [847.4, 265.5],
  [867.2, 268.5], [873.2, 291.2], [872.2, 305.1], [879.1, 320.9], [879.1, 345.7], [866.2, 359.5],
  [866.2, 364.5], [871.2, 370.4], [870.2, 386.2], [860.3, 400.1], [852.4, 401.1], [836.5, 396.1],
  [817.7, 379.3], [796.9, 379.3], [787.0, 372.4], [786.1, 364.5], [779.1, 357.5], [762.3, 348.6],
  [762.3, 340.7], [742.5, 319.9], [742.5, 310.0], [738.5, 306.1], [721.7, 292.2], [701.9, 288.3],
  [695.0, 282.3], [665.3, 284.3], [665.3, 278.4], [654.4, 278.4], [608.9, 285.3], [580.2, 285.3],
  [544.5, 251.6], [536.6, 248.7], [440.6, 208.1], [413.9, 210.1], [397.1, 219.0], [385.2, 201.2],
  [374.3, 170.5], [514.8, 236.8], [510.9, 245.7], [500.0, 255.6], [488.1, 259.6], [487.1, 269.4],
  [481.2, 278.4], [483.2, 294.2], [475.3, 294.2], [453.5, 285.3], [455.5, 252.6], [447.5, 249.7],
  [447.5, 240.7], [443.6, 232.8], [444.6, 224.9], [440.6, 221.9], [402.0, 254.6], [410.9, 263.5],
  [407.9, 270.4], [388.2, 260.5], [355.5, 231.8], [335.7, 232.8], [321.8, 240.7], [304.0, 242.7],
  [302.0, 240.7], [257.5, 240.7], [224.8, 247.7], [218.9, 244.7], [210.0, 245.7], [208.0, 225.9],
  [442.6, 284.3], [410.9, 273.4], [209.0, 251.6], [227.8, 271.4], [238.7, 272.4], [247.6, 278.4],
  [285.2, 281.3], [285.2, 296.2], [285.2, 316.0], [289.2, 317.0], [289.2, 332.8], [306.0, 338.7],
  [303.0, 368.4], [293.1, 374.4], [291.2, 367.4], [276.3, 366.4], [248.6, 358.5], [242.7, 359.5],
  [236.7, 341.7], [222.9, 342.7], [220.9, 349.6], [213.9, 355.6], [183.3, 349.6], [182.3, 355.6],
  [178.3, 356.6], [156.5, 351.6], [153.6, 346.7], [142.7, 347.6], [146.6, 357.5], [142.7, 362.5],
  [129.8, 361.5], [122.9, 349.6], [122.9, 338.7], [132.8, 327.8], [129.8, 315.0], [133.8, 305.1],
  [132.8, 295.2], [139.7, 289.2], [139.7, 280.3], [159.5, 273.4], [163.5, 266.5], [167.4, 266.5],
  [162.5, 150.7], [198.1, 147.7], [197.1, 125.9], [202.1, 124.9], [329.8, 247.7], [326.8, 271.4],
  [333.7, 272.4], [332.7, 276.4], [324.8, 277.4], [321.8, 296.2], [316.9, 300.1], [310.0, 296.2],
  [402.0, 273.4], [398.1, 276.4], [399.0, 299.1], [377.3, 302.1], [376.3, 313.0], [375.3, 321.9],
  [349.6, 321.9], [347.6, 298.2], [349.6, 343.7], [334.7, 344.7], [400.0, 314.0], [400.0, 327.8],
  [404.0, 329.8], [401.0, 373.4], [415.9, 373.4], [414.9, 384.3], [389.1, 387.2], [340.6, 399.1],
  [321.8, 380.3], [320.8, 377.3], [307.0, 373.4], [492.1, 324.9], [491.1, 328.8], [504.0, 373.4],
  [471.3, 388.2], [446.6, 387.2], [583.1, 290.2], [575.2, 299.1], [564.3, 319.9], [551.5, 313.0],
  [520.8, 320.9], [509.9, 317.9], [600.0, 299.1], [603.9, 323.9], [601.9, 346.7], [593.0, 371.4],
  [577.2, 380.3], [546.5, 379.3], [507.9, 383.3], [683.1, 345.7], [678.2, 359.5], [672.2, 359.5],
  [664.3, 355.6], [618.8, 353.6], [863.3, 416.9], [853.4, 416.9], [840.5, 423.9], [826.6, 423.9],
  [808.8, 417.9], [800.9, 422.9], [785.1, 423.9], [771.2, 437.7], [750.4, 430.8], [733.6, 431.8],
  [722.7, 438.7], [709.8, 438.7], [692.0, 454.5], [688.1, 453.6], [684.1, 460.5], [675.2, 458.5],
  [662.3, 466.4], [644.5, 466.4], [570.3, 459.5], [572.3, 443.7], [587.1, 414.9], [594.0, 380.3],
  [526.7, 457.5], [522.8, 451.6], [516.8, 415.9], [509.9, 404.1], [528.7, 468.4], [517.8, 468.4],
  [501.0, 478.3], [481.2, 480.3], [481.2, 479.3], [465.4, 478.3], [415.9, 461.5], [380.2, 446.6],
  [374.3, 441.7], [373.3, 437.7], [382.2, 420.9], [381.2, 416.9], [390.1, 394.2], [369.3, 445.6],
  [353.5, 487.2], [348.6, 511.0], [314.9, 495.1], [313.9, 491.2], [324.8, 475.3], [325.8, 467.4],
  [319.9, 461.5], [307.0, 465.4], [289.2, 462.5], [288.2, 458.5], [299.1, 431.8], [305.0, 426.8],
  [305.0, 404.1], [316.9, 401.1], [318.9, 383.3], [308.0, 500.1], [236.7, 602.0], [205.0, 593.1],
  [188.2, 576.3], [174.4, 567.4], [166.4, 555.5], [184.3, 541.6], [168.4, 528.8], [175.3, 506.0],
  [175.3, 446.6], [185.2, 435.7], [228.8, 424.8], [210.0, 417.9], [210.0, 414.0], [253.5, 386.2],
  [198.1, 602.0], [187.2, 594.1], [180.3, 601.0], [176.3, 600.0], [168.4, 608.9], [171.4, 616.9],
  [166.4, 625.8], [170.4, 629.7], [160.5, 651.5], [147.6, 652.5], [134.8, 639.6], [146.6, 626.8],
  [143.7, 619.8], [149.6, 613.9], [143.7, 608.0], [125.9, 627.8], [119.9, 630.7], [115.0, 623.8],
  [138.7, 597.1], [117.9, 571.3], [136.7, 563.4], [144.7, 576.3], [148.6, 572.3], [153.6, 572.3],
  [158.5, 579.3], [161.5, 579.3], [390.1, 526.8], [355.5, 511.9], [349.6, 512.9], [462.4, 503.0],
  [459.4, 507.0], [451.5, 547.6], [423.8, 543.6], [390.1, 527.8], [490.1, 567.4], [480.2, 568.4],
  [448.5, 563.4], [530.7, 543.6], [523.8, 543.6], [527.7, 564.4], [502.0, 571.3], [492.1, 570.3],
  [680.1, 464.4], [680.1, 486.2], [699.9, 488.2], [700.9, 504.0], [665.3, 501.1], [665.3, 516.9],
  [653.4, 517.9], [667.3, 533.7], [668.3, 540.7], [661.3, 548.6], [651.4, 555.5], [642.5, 545.6],
  [613.8, 545.6], [611.8, 548.6], [626.7, 569.4], [625.7, 573.3], [583.1, 581.2], [579.2, 583.2],
  [580.2, 596.1], [577.2, 597.1], [561.4, 597.1], [550.5, 592.1], [530.7, 598.1], [527.7, 580.2],
  [531.7, 575.3], [430.7, 630.7], [404.0, 624.8], [361.4, 604.0], [368.4, 587.2], [370.3, 566.4],
  [376.3, 564.4], [526.7, 599.1], [526.7, 611.9], [536.6, 655.5], [541.6, 664.4], [540.6, 670.3],
  [500.0, 677.2], [502.0, 706.9], [494.1, 726.7], [463.4, 726.7], [464.4, 713.9], [460.4, 713.9],
  [460.4, 710.9], [464.4, 687.1], [418.8, 682.2], [417.8, 675.3], [422.8, 666.4], [407.0, 722.8],
  [416.9, 737.6], [416.9, 741.6], [410.9, 744.6], [427.7, 769.3], [422.8, 796.0], [417.8, 796.0],
  [415.9, 776.2], [411.9, 773.3], [371.3, 775.2], [371.3, 770.3], [368.4, 769.3], [369.3, 780.2],
  [389.1, 788.1], [389.1, 791.1], [368.4, 798.0], [356.5, 798.0], [335.7, 786.1], [339.7, 768.3],
  [336.7, 737.6], [335.7, 734.7], [330.7, 734.7], [325.8, 720.8], [324.8, 710.9], [327.8, 705.9],
  [320.8, 705.0], [319.9, 707.9], [314.9, 707.9], [309.0, 705.9], [317.9, 674.3], [315.9, 671.3],
  [309.0, 671.3], [307.0, 659.4], [302.0, 655.5], [305.0, 641.6], [297.1, 633.7], [303.0, 620.8],
  [302.0, 612.9], [310.9, 605.0], [312.9, 567.4], [321.8, 550.6], [340.6, 558.5], [345.6, 550.6],
  [664.3, 553.5], [678.2, 551.5], [682.1, 557.5], [682.1, 587.2], [678.2, 588.2], [666.3, 583.2],
  [664.3, 604.0], [662.3, 608.9], [658.4, 608.9], [657.4, 635.7], [664.3, 648.5], [679.2, 660.4],
  [688.1, 651.5], [745.5, 649.5], [744.5, 659.4], [739.5, 662.4], [740.5, 668.3], [742.5, 682.2],
  [726.7, 686.2], [720.7, 698.0], [706.9, 698.0], [702.9, 701.0], [704.9, 705.0], [695.0, 705.9],
  [683.1, 700.0], [671.2, 704.0], [672.2, 707.9], [647.5, 705.0], [634.6, 713.9], [618.8, 709.9],
  [609.9, 720.8], [594.0, 725.7], [590.1, 730.7], [588.1, 741.6], [579.2, 739.6], [570.3, 748.5],
  [558.4, 749.5], [556.4, 753.5], [549.5, 755.4], [520.8, 757.4], [514.8, 762.4], [498.0, 757.4],
  [489.1, 762.4], [494.1, 744.6], [705.9, 707.9], [701.9, 709.9], [689.1, 708.9], [678.2, 712.9],
  [681.1, 714.9], [681.1, 716.8], [677.2, 715.8], [677.2, 726.7], [680.1, 731.7], [665.3, 732.7],
  [655.4, 739.6], [654.4, 732.7], [638.6, 735.6], [638.6, 728.7], [635.6, 728.7], [624.7, 734.7],
  [623.7, 756.4], [608.9, 760.4], [607.9, 749.5], [604.9, 749.5], [599.0, 752.5], [599.0, 763.4],
  [588.1, 765.3], [577.2, 773.3], [556.4, 778.2], [543.6, 789.1], [504.9, 794.0], [499.0, 786.1],
  [502.0, 777.2], [491.1, 770.3], [754.4, 647.6], [757.3, 631.7], [761.3, 625.8], [771.2, 626.8],
  [778.1, 623.8], [779.1, 626.8], [783.1, 626.8], [788.0, 622.8], [793.0, 625.8], [795.9, 618.8],
  [801.9, 619.8], [805.8, 615.9], [806.8, 605.0], [811.8, 599.1], [816.7, 599.1], [818.7, 602.0],
  [832.6, 602.0], [835.5, 590.1], [839.5, 590.1], [845.4, 603.0], [855.3, 602.0], [866.2, 608.9],
  [881.1, 607.0], [885.0, 609.9], [883.1, 616.9], [833.6, 617.9], [824.7, 626.8], [810.8, 624.8],
  [814.8, 640.6], [810.8, 644.6], [786.1, 647.6], [779.1, 644.6], [776.2, 652.5], [763.3, 653.5],
  [755.4, 662.4],
];

interface RawCommuneTopology {
  readonly id: string;
  readonly name: string;
  readonly vertexIndices: readonly number[];
}

const RAW_COMMUNE_TOPOLOGIES: readonly RawCommuneTopology[] = [
  {
    id: "cerrillos",
    name: "Cerrillos",
    vertexIndices: [300, 299, 298, 364, 363, 362, 361, 360, 365, 366, 367, 368, 369, 370, 371, 372, 373, 374, 375, 376, 377, 378, 379, 380],
  },
  {
    id: "cerro-navia",
    name: "Cerro Navia",
    vertexIndices: [220, 274, 275, 276, 277, 278, 279, 280, 281, 235, 234, 233, 232, 231, 230, 226, 225, 224, 223, 222, 221],
  },
  {
    id: "conchali",
    name: "Conchalí",
    vertexIndices: [5, 62, 61, 194, 195, 196, 197, 198, 9, 8, 7, 6],
  },
  {
    id: "el-bosque",
    name: "El Bosque",
    vertexIndices: [429, 428, 427, 432, 463, 464, 465, 466, 467, 468],
  },
  {
    id: "estacion-central",
    name: "Estación Central",
    vertexIndices: [286, 292, 293, 294, 295, 296, 297, 298, 299, 300, 301, 302, 240, 239, 291, 290, 288, 287],
  },
  {
    id: "huechuraba",
    name: "Huechuraba",
    vertexIndices: [53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 5, 4, 3, 2, 1, 0, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88],
  },
  {
    id: "independencia",
    name: "Independencia",
    vertexIndices: [194, 213, 212, 211, 210, 209, 208, 207, 228, 229, 216, 215, 214, 196, 195],
  },
  {
    id: "la-cisterna",
    name: "La Cisterna",
    vertexIndices: [358, 357, 425, 426, 427, 428, 429, 422],
  },
  {
    id: "la-florida",
    name: "La Florida",
    vertexIndices: [348, 344, 343, 342, 341, 340, 438, 439, 440, 441, 442, 443, 444, 445, 446, 447, 448, 449, 450, 451, 452, 453, 454, 455, 456, 457, 458, 459, 460, 461, 462, 435, 434, 433, 352],
  },
  {
    id: "la-granja",
    name: "La Granja",
    vertexIndices: [352, 433, 434, 435, 436, 437, 430, 355, 354, 353],
  },
  {
    id: "la-pintana",
    name: "La Pintana",
    vertexIndices: [432, 431, 430, 437, 436, 435, 462, 461, 460, 469, 470, 471, 472, 473, 474, 475, 476, 477, 478, 479, 480, 481, 482, 483, 484, 463],
  },
  {
    id: "la-reina",
    name: "La Reina",
    vertexIndices: [179, 321, 322, 323, 324, 325, 316, 315, 314, 308, 191, 190, 189, 188, 187, 186, 185, 184, 183, 182, 181, 180],
  },
  {
    id: "las-condes",
    name: "Las Condes",
    vertexIndices: [89, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 187, 188, 189, 190, 191, 192, 193, 142, 141, 140, 139, 138, 137, 92, 91, 90],
  },
  {
    id: "lo-barnechea",
    name: "Lo Barnechea",
    vertexIndices: [89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136],
  },
  {
    id: "lo-espejo",
    name: "Lo Espejo",
    vertexIndices: [360, 359, 358, 422, 423, 424, 367, 366, 365],
  },
  {
    id: "lo-prado",
    name: "Lo Prado",
    vertexIndices: [235, 281, 280, 279, 289, 288, 290, 291, 239, 238, 237, 236],
  },
  {
    id: "macul",
    name: "Macul",
    vertexIndices: [317, 347, 346, 345, 344, 348, 349, 350, 351, 320, 319, 318],
  },
  {
    id: "maipu",
    name: "Maipú",
    vertexIndices: [240, 302, 301, 300, 380, 379, 378, 377, 376, 375, 374, 373, 372, 371, 370, 369, 368, 381, 382, 383, 384, 385, 386, 387, 388, 389, 390, 391, 392, 393, 394, 395, 245, 244, 243, 242, 241],
  },
  {
    id: "nunoa",
    name: "Ñuñoa",
    vertexIndices: [308, 314, 315, 316, 317, 318, 319, 320, 305, 304, 303, 313, 312, 311, 310, 309],
  },
  {
    id: "padre-hurtado",
    name: "Padre Hurtado",
    vertexIndices: [385, 384, 383, 396, 397, 398, 399, 400, 401, 402, 403, 404, 405, 406, 407, 408, 409, 410, 411, 412, 413, 414, 415, 416, 417, 418, 419, 420, 421],
  },
  {
    id: "pedro-aguirre-cerda",
    name: "Pedro Aguirre Cerda",
    vertexIndices: [297, 307, 358, 359, 360, 361, 362, 363, 364, 298],
  },
  {
    id: "penalolen",
    name: "Peñalolén",
    vertexIndices: [179, 178, 177, 176, 175, 174, 173, 172, 171, 326, 327, 328, 329, 330, 331, 332, 333, 334, 335, 336, 337, 338, 339, 340, 341, 342, 343, 344, 345, 346, 347, 317, 316, 325, 324, 323, 322, 321],
  },
  {
    id: "pirque",
    name: "Pirque",
    vertexIndices: [550, 572, 573, 574, 575, 576, 577, 578, 579, 580, 581, 582, 583, 584, 585, 586, 587, 588, 589, 590, 591, 592, 593, 594, 595, 596, 597, 598, 599, 600, 601, 570, 569, 568, 567, 566, 565, 564, 563, 562, 561, 560, 559, 558, 557, 556, 555, 554, 553, 552, 551],
  },
  {
    id: "providencia",
    name: "Providencia",
    vertexIndices: [143, 142, 193, 192, 191, 308, 309, 310, 311, 312, 313, 303, 205, 204, 203, 202, 201, 200, 199],
  },
  {
    id: "pudahuel",
    name: "Pudahuel",
    vertexIndices: [25, 24, 23, 227, 226, 230, 231, 232, 233, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243, 244, 245, 246, 247, 248, 249, 250, 251, 252, 253, 254, 255, 256, 257, 258, 259, 260, 261, 262, 263, 264, 265, 266, 267, 268, 269, 270, 271, 272, 273],
  },
  {
    id: "puente-alto",
    name: "Puente Alto",
    vertexIndices: [447, 528, 529, 530, 531, 532, 533, 534, 535, 536, 537, 538, 539, 540, 541, 542, 543, 544, 545, 546, 547, 548, 549, 550, 551, 552, 553, 554, 555, 556, 557, 558, 559, 560, 561, 562, 563, 564, 565, 566, 567, 568, 569, 570, 571, 476, 475, 474, 473, 472, 471, 470, 469, 460, 459, 458, 457, 456, 455, 454, 453, 452, 451, 450, 449, 448],
  },
  {
    id: "quilicura",
    name: "Quilicura",
    vertexIndices: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52],
  },
  {
    id: "quinta-normal",
    name: "Quinta Normal",
    vertexIndices: [216, 229, 282, 283, 284, 285, 286, 287, 288, 289, 279, 278, 277, 276, 275, 274, 220, 219, 218, 217],
  },
  {
    id: "recoleta",
    name: "Recoleta",
    vertexIndices: [61, 60, 59, 58, 144, 143, 199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 194],
  },
  {
    id: "renca",
    name: "Renca",
    vertexIndices: [9, 198, 197, 196, 214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10],
  },
  {
    id: "san-bernardo",
    name: "San Bernardo",
    vertexIndices: [422, 429, 468, 467, 466, 465, 464, 463, 484, 483, 482, 485, 486, 487, 488, 489, 490, 491, 492, 493, 494, 495, 496, 497, 498, 499, 500, 501, 502, 503, 504, 505, 506, 507, 508, 509, 510, 511, 512, 513, 514, 515, 516, 517, 518, 519, 520, 521, 522, 523, 524, 525, 526, 527, 424, 423],
  },
  {
    id: "san-joaquin",
    name: "San Joaquín",
    vertexIndices: [305, 320, 351, 350, 349, 348, 352, 353, 354, 355, 356, 306],
  },
  {
    id: "san-jose-de-maipo",
    name: "San José de Maipo",
    vertexIndices: [544, 543, 542, 541, 602, 603, 604, 605, 606, 607, 608, 609, 610, 611, 612, 613, 614, 615, 616, 617, 618, 619, 620, 621, 622, 623, 624, 625, 626, 627, 628, 629, 630, 631, 632, 633, 634, 635, 636],
  },
  {
    id: "san-miguel",
    name: "San Miguel",
    vertexIndices: [306, 356, 357, 358, 307],
  },
  {
    id: "san-ramon",
    name: "San Ramón",
    vertexIndices: [357, 356, 355, 430, 431, 432, 427, 426, 425],
  },
  {
    id: "santiago",
    name: "Santiago",
    vertexIndices: [229, 228, 207, 206, 205, 303, 304, 305, 306, 307, 297, 296, 295, 294, 293, 292, 286, 285, 284, 283, 282],
  },
  {
    id: "vitacura",
    name: "Vitacura",
    vertexIndices: [99, 98, 97, 96, 95, 94, 93, 92, 137, 138, 139, 140, 141, 142, 143, 144, 58, 57, 56, 55, 54, 53, 145, 146, 147, 148, 149, 150],
  },
];

/**
 * Conjunto fijo y determinista de 8 arcos estáticos para movimiento reducido (RF-18),
 * conectando pares representativos de toda la ciudad dentro de las 37 comunas de Santiago.
 */
export const REDUCED_MOTION_STATIC_ARCS: readonly (readonly [string, string])[] = [
  ["quilicura", "las-condes"],
  ["huechuraba", "maipu"],
  ["lo-barnechea", "pudahuel"],
  ["vitacura", "san-bernardo"],
  ["pudahuel", "penalolen"],
  ["padre-hurtado", "la-florida"],
  ["santiago", "puente-alto"],
  ["san-bernardo", "san-jose-de-maipo"],
];

function formatCoord(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function buildPolygonPathD(polygon: readonly Point2D[]): string {
  if (polygon.length === 0) {
    return "";
  }
  const parts: string[] = [
    `M ${formatCoord(polygon[0].x)} ${formatCoord(polygon[0].y)}`,
  ];
  for (let i = 1; i < polygon.length; i += 1) {
    parts.push(`L ${formatCoord(polygon[i].x)} ${formatCoord(polygon[i].y)}`);
  }
  parts.push("Z");
  return parts.join(" ");
}

/**
 * Determina mediante ray-casting si un punto 2D está estrictamente contenido dentro de un polígono.
 */
export function isPointInPolygon(
  point: Point2D,
  polygon: readonly Point2D[],
): boolean {
  if (polygon.length < 3) {
    return false;
  }

  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersects =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
}

/**
 * Calcula la distancia euclidiana mínima desde un punto 2D a un segmento [a, b].
 */
export function pointToSegmentDistance(
  point: Point2D,
  a: Point2D,
  b: Point2D,
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;

  if (lengthSq === 0) {
    return Math.hypot(point.x - a.x, point.y - a.y);
  }

  const t = Math.max(
    0,
    Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq),
  );
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;

  return Math.hypot(point.x - projX, point.y - projY);
}

/**
 * Distancia con signo desde un punto al borde de un polígono:
 * positiva si el punto es estrictamente interior, negativa si es exterior.
 */
export function signedDistanceToPolygon(
  point: Point2D,
  polygon: readonly Point2D[],
): number {
  if (polygon.length < 3) {
    return Number.NEGATIVE_INFINITY;
  }

  let minDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polygon.length; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    const dist = pointToSegmentDistance(point, a, b);
    if (dist < minDist) {
      minDist = dist;
    }
  }

  return isPointInPolygon(point, polygon) ? minDist : -minDist;
}

interface VisualCenterCell {
  readonly x: number;
  readonly y: number;
  readonly halfSize: number;
  readonly dist: number;
  readonly maxPotential: number;
}

function createCell(
  x: number,
  y: number,
  halfSize: number,
  polygon: readonly Point2D[],
): VisualCenterCell {
  const dist = signedDistanceToPolygon({ x, y }, polygon);
  return {
    x,
    y,
    halfSize,
    dist,
    maxPotential: dist + halfSize * SQRT2,
  };
}

function pushCellHeap(heap: VisualCenterCell[], cell: VisualCenterCell): void {
  heap.push(cell);
  let idx = heap.length - 1;
  while (idx > 0) {
    const parent = (idx - 1) >> 1;
    if (heap[parent].maxPotential >= heap[idx].maxPotential) {
      break;
    }
    const tmp = heap[parent];
    heap[parent] = heap[idx];
    heap[idx] = tmp;
    idx = parent;
  }
}

function popCellHeap(heap: VisualCenterCell[]): VisualCenterCell | undefined {
  if (heap.length === 0) {
    return undefined;
  }
  const top = heap[0];
  const last = heap.pop()!;
  if (heap.length > 0) {
    heap[0] = last;
    let idx = 0;
    const len = heap.length;
    while (true) {
      const left = idx * 2 + 1;
      const right = left + 1;
      let largest = idx;
      if (left < len && heap[left].maxPotential > heap[largest].maxPotential) {
        largest = left;
      }
      if (right < len && heap[right].maxPotential > heap[largest].maxPotential) {
        largest = right;
      }
      if (largest === idx) {
        break;
      }
      const tmp = heap[idx];
      heap[idx] = heap[largest];
      heap[largest] = tmp;
      idx = largest;
    }
  }
  return top;
}

function computeAreaCentroid(polygon: readonly Point2D[]): Point2D {
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < polygon.length; i += 1) {
    const p0 = polygon[i];
    const p1 = polygon[(i + 1) % polygon.length];
    const cross = p0.x * p1.y - p1.x * p0.y;
    twiceArea += cross;
    cx += (p0.x + p1.x) * cross;
    cy += (p0.y + p1.y) * cross;
  }

  if (Math.abs(twiceArea) < 1e-6) {
    const avgX = polygon.reduce((s, p) => s + p.x, 0) / polygon.length;
    const avgY = polygon.reduce((s, p) => s + p.y, 0) / polygon.length;
    return { x: avgX, y: avgY };
  }

  return {
    x: cx / (3 * twiceArea),
    y: cy / (3 * twiceArea),
  };
}

/**
 * Calcula el centro visual estrictamente interior (polo de inaccesibilidad tipo polylabel)
 * garantizando máxima holgura al borde incluso en comunas cóncavas o irregulares (RF-10).
 */
export function computeVisualCenter(
  polygon: readonly Point2D[],
  precision: number = 0.5,
): { readonly x: number; readonly y: number; readonly clearance: number } {
  if (polygon.length < 3) {
    const fallback = polygon[0] ?? { x: 0, y: 0 };
    return { x: fallback.x, y: fallback.y, clearance: 0 };
  }

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const pt of polygon) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const minSpan = Math.min(width, height);
  if (minSpan <= 0) {
    return { x: minX, y: minY, clearance: 0 };
  }

  const initialCellSize = minSpan / 8;
  const halfInitial = initialCellSize / 2;
  const tol = Number.isFinite(precision) && precision > 0 ? precision : 0.5;

  // 1. Semillas iniciales: centroide por área y centro del bounding box
  const centroid = computeAreaCentroid(polygon);
  let bestCell = createCell(centroid.x, centroid.y, 0, polygon);

  const bboxCenter = createCell(
    minX + width / 2,
    minY + height / 2,
    0,
    polygon,
  );
  if (bboxCenter.dist > bestCell.dist) {
    bestCell = bboxCenter;
  }

  // 2. Grilla inicial de celdas cubriendo todo el bounding box
  const heap: VisualCenterCell[] = [];
  for (let y = minY; y < maxY; y += initialCellSize) {
    for (let x = minX; x < maxX; x += initialCellSize) {
      pushCellHeap(
        heap,
        createCell(x + halfInitial, y + halfInitial, halfInitial, polygon),
      );
    }
  }

  // 3. Refinamiento branch-and-bound determinista acotado
  let iterations = 0;
  const maxIterations = 600;
  while (heap.length > 0 && iterations < maxIterations) {
    iterations += 1;
    const cell = popCellHeap(heap)!;

    if (cell.dist > bestCell.dist) {
      bestCell = cell;
    }
    if (cell.maxPotential - bestCell.dist <= tol) {
      continue;
    }

    const nextHalf = cell.halfSize / 2;
    pushCellHeap(
      heap,
      createCell(cell.x - nextHalf, cell.y - nextHalf, nextHalf, polygon),
    );
    pushCellHeap(
      heap,
      createCell(cell.x + nextHalf, cell.y - nextHalf, nextHalf, polygon),
    );
    pushCellHeap(
      heap,
      createCell(cell.x - nextHalf, cell.y + nextHalf, nextHalf, polygon),
    );
    pushCellHeap(
      heap,
      createCell(cell.x + nextHalf, cell.y + nextHalf, nextHalf, polygon),
    );
  }

  const roundedX = Math.round(bestCell.x * 100) / 100;
  const roundedY = Math.round(bestCell.y * 100) / 100;
  const roundedClearance = signedDistanceToPolygon(
    { x: roundedX, y: roundedY },
    polygon,
  );

  if (roundedClearance > 0) {
    return {
      x: roundedX,
      y: roundedY,
      clearance: Math.round(roundedClearance * 1000) / 1000,
    };
  }

  return {
    x: bestCell.x,
    y: bestCell.y,
    clearance: bestCell.dist,
  };
}

/**
 * Calcula la distancia máxima desde el centro visual a todos los vértices del polígono
 * más un margen opcional para asegurar cobertura del 100 % de la comuna por la ola expansiva (RF-12).
 */
export function computePolygonMaxRadius(
  center: Point2D,
  polygon: readonly Point2D[],
  paddingSvg: number = DEFAULT_WAVE_PADDING_SVG,
): number {
  const pad = Number.isFinite(paddingSvg) && paddingSvg > 0 ? paddingSvg : 0;
  let maxDist = 0;

  for (const vertex of polygon) {
    const dist = Math.hypot(vertex.x - center.x, vertex.y - center.y);
    if (dist > maxDist) {
      maxDist = dist;
    }
  }

  return maxDist + pad;
}

/**
 * Catálogo topológico fiel e inmutable de las 37 comunas de Santiago (RF-9, RF-10, RF-12).
 */
export const SANTIAGO_COMMUNES: readonly SantiagoCommunePolygon[] =
  RAW_COMMUNE_TOPOLOGIES.map((raw) => {
    const polygon: readonly Point2D[] = raw.vertexIndices.map((index) => {
      const [x, y] = SHARED_VERTICES[index];
      return { x, y };
    });
    const pathD = buildPolygonPathD(polygon);
    const visualCenter = computeVisualCenter(polygon);
    const maxRadius = computePolygonMaxRadius(visualCenter, polygon);

    return {
      id: raw.id,
      name: raw.name,
      polygon,
      pathD,
      x: visualCenter.x,
      y: visualCenter.y,
      clearance: visualCenter.clearance,
      maxRadius,
    };
  });

function pointKey(pt: Point2D): string {
  return `${Math.round(pt.x * 10)},${Math.round(pt.y * 10)}`;
}

function canonicalEdgeKey(a: Point2D, b: Point2D): string {
  const ka = pointKey(a);
  const kb = pointKey(b);
  return ka <= kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

/**
 * Extrae automáticamente los segmentos de contorno exterior de la ciudad:
 * las aristas compartidas por 2 comunas vecinas (count >= 2) son divisiones internas,
 * mientras que las aristas con count === 1 conforman el perímetro exterior (RF-9).
 */
export function extractOuterContourSegments(
  communes: readonly Pick<SantiagoCommunePolygon, "polygon">[] = SANTIAGO_COMMUNES,
): readonly LineSegment2D[] {
  const edgeCounts = new Map<
    string,
    { readonly segment: LineSegment2D; count: number }
  >();

  for (const commune of communes) {
    const poly = commune.polygon;
    for (let i = 0; i < poly.length; i += 1) {
      const from = poly[i];
      const to = poly[(i + 1) % poly.length];
      const key = canonicalEdgeKey(from, to);
      const existing = edgeCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        edgeCounts.set(key, { segment: { from, to }, count: 1 });
      }
    }
  }

  const outer: LineSegment2D[] = [];
  for (const entry of edgeCounts.values()) {
    if (entry.count === 1) {
      outer.push(entry.segment);
    }
  }

  return outer;
}

function buildOuterSilhouettePathD(
  segments: readonly LineSegment2D[],
): string {
  if (segments.length === 0) {
    return "";
  }

  const outgoing = new Map<string, LineSegment2D[]>();
  for (const seg of segments) {
    const k = pointKey(seg.from);
    const list = outgoing.get(k);
    if (list) {
      list.push(seg);
    } else {
      outgoing.set(k, [seg]);
    }
  }

  const visited = new Set<LineSegment2D>();
  const subpaths: string[] = [];

  for (const startSeg of segments) {
    if (visited.has(startSeg)) {
      continue;
    }
    const chain: Point2D[] = [startSeg.from];
    let currentSeg: LineSegment2D | undefined = startSeg;
    while (currentSeg && !visited.has(currentSeg)) {
      visited.add(currentSeg);
      chain.push(currentSeg.to);
      const nextList = outgoing.get(pointKey(currentSeg.to));
      currentSeg = nextList?.find((candidate) => !visited.has(candidate));
    }
    if (chain.length > 2) {
      // Eliminar el cierre duplicado si coincide con el vértice inicial
      const first = chain[0];
      const last = chain[chain.length - 1];
      if (pointKey(first) === pointKey(last)) {
        chain.pop();
      }
      subpaths.push(buildPolygonPathD(chain));
    }
  }

  return subpaths.join(" ");
}

export const OUTER_CONTOUR_SEGMENTS: readonly LineSegment2D[] =
  extractOuterContourSegments(SANTIAGO_COMMUNES);

export const OUTER_SILHOUETTE_PATH_D: string = buildOuterSilhouettePathD(
  OUTER_CONTOUR_SEGMENTS,
);

interface CommuneBoundingBox {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly polygon: readonly Point2D[];
}

const COMMUNE_BBOXES: readonly CommuneBoundingBox[] = SANTIAGO_COMMUNES.map(
  (commune) => {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    for (const pt of commune.polygon) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    return { minX, maxX, minY, maxY, polygon: commune.polygon };
  },
);

const GLOBAL_MAP_BOUNDS = (() => {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const box of COMMUNE_BBOXES) {
    if (box.minX < minX) minX = box.minX;
    if (box.maxX > maxX) maxX = box.maxX;
    if (box.minY < minY) minY = box.minY;
    if (box.maxY > maxY) maxY = box.maxY;
  }

  return { minX, maxX, minY, maxY };
})();

/**
 * Genera una matriz hexagonal determinista de puntos recortada estrictamente
 * a la unión de los 37 polígonos comunales de Santiago (RF-9).
 */
export function generateSilhouetteDotMatrix(
  spacingSvg: number = DEFAULT_DOT_SPACING_SVG,
): readonly Point2D[] {
  const stepX =
    Number.isFinite(spacingSvg) && spacingSvg > 0
      ? Math.max(4, spacingSvg)
      : DEFAULT_DOT_SPACING_SVG;
  const stepY = stepX * (Math.sqrt(3) / 2);

  const { minX, maxX, minY, maxY } = GLOBAL_MAP_BOUNDS;
  const dots: Point2D[] = [];
  let rowIndex = 0;

  for (let y = minY; y <= maxY; y += stepY) {
    const rowOffset = rowIndex % 2 === 1 ? stepX / 2 : 0;
    for (let x = minX - stepX + rowOffset; x <= maxX + stepX; x += stepX) {
      const candidate: Point2D = {
        x: Math.round(x * 100) / 100,
        y: Math.round(y * 100) / 100,
      };

      if (
        candidate.x < 0 ||
        candidate.x > MAP_VIEWBOX_WIDTH ||
        candidate.y < 0 ||
        candidate.y > MAP_VIEWBOX_HEIGHT
      ) {
        continue;
      }

      let insideAny = false;
      for (const box of COMMUNE_BBOXES) {
        if (
          candidate.x >= box.minX &&
          candidate.x <= box.maxX &&
          candidate.y >= box.minY &&
          candidate.y <= box.maxY &&
          isPointInPolygon(candidate, box.polygon)
        ) {
          insideAny = true;
          break;
        }
      }

      if (insideAny) {
        dots.push(candidate);
      }
    }
    rowIndex += 1;
  }

  return dots;
}

/**
 * Retorna los IDs de las 37 comunas ordenados alfabéticamente en español de Chile (es-CL):
 * Cerrillos primero, Vitacura último, Ñuñoa entre Maipú y Padre Hurtado (RF-17).
 */
export function getAlphabeticalCommuneIds(
  communes: readonly Pick<SantiagoCommunePolygon, "id" | "name">[] = SANTIAGO_COMMUNES,
): readonly string[] {
  return [...communes]
    .sort((a, b) => a.name.localeCompare(b.name, "es-CL"))
    .map((commune) => commune.id);
}
