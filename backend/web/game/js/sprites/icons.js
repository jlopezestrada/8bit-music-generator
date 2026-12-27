// Icons: what Chip carries, charms, the six Voices, and the small signs of the strip at the top.

import { defineSprite } from "../gfx/sprite.js";
import { Painter } from "../gfx/image.js";
import { C } from "../gfx/palette.js";

/** A frame painted with text or a function, with an outline of one pixel around it. */
function drawn(art, ink = "0", x = 1, y = 1) {
  return (p) => {
    if (typeof art === "string") p.text(art, x, y);
    else art(p);
    if (ink) p.outline(ink);
  };
}

/** An icon of 16 x 16. A text of 14 x 14 leaves room for the outline. */
function icon(id, ink, art, x = 1, y = 1) {
  defineSprite(`icon_${id}`, { size: [16, 16], frames: { idle: drawn(art, ink, x, y) } });
}

/** Paint each point of a disc with the colour that a function gives for its distance and angle. */
function disc(p, cx, cy, r, paint) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) {
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
      if (d <= r) p.px(x, y, paint(d, Math.atan2(dy, dx), dx, dy));
    }
  }
}

// ---------------------------------------------------------------- weapons and tools

const FORK = `
  ..ffe....ffe..
  ..fed....fed..
  ..fed....fed..
  ..fed....fed..
  ..fed....fed..
  ..fed....fed..
  ..fee....fed..
  ..dffe..feec..
  ...dfffeeec...
  ....ddeecc....
  ......ed......
  .....jkkj.....
  .....ijji.....
  .....fedc.....`;
icon("fork", "a", FORK);
icon("fork2", "1", (p) => p.text(FORK, 1, 1).swap("cdefijk", "3467DEF").px(2, 1, "7").px(9, 1, "7"));
icon("fork3", "b", (p) => p.text(FORK, 1, 1).swap("cdefijk", "nopqyzA").text(`
  7.
  77
  67
  .7`, 1, 9).text(`
  .7
  76
  76
  7.`, 13, 9).px(7, 10, "j").px(8, 10, "k").px(7, 9, "l").px(8, 9, "j"));

icon("cymbal", "a", (p) => {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      // A disc that leans to the left, seen from above.
      const u = (x - 7.4) * 0.92 - (y - 7.4) * 0.4, v = (x - 7.4) * 0.4 + (y - 7.4) * 0.92;
      const d = Math.hypot(u / 7.2, v / 5.2), angle = Math.atan2(v / 5.2, u / 7.2);
      if (d > 1) {
        if (Math.hypot(u / 7.2, (v - 1) / 5.2) <= 1) p.px(x, y, "m");
        continue;
      }
      const shine = Math.cos(2 * (angle + 2.1));
      if (d > 0.86) p.px(x, y, v < 0 ? "q" : u > 2 ? "n" : "o");
      else if (d > 0.4) p.px(x, y, shine > 0.8 ? "7" : shine > 0.45 ? "q" : shine < -0.75 ? "o" : "p");
      else p.px(x, y, d > 0.3 ? (v > 0 ? "n" : "o") : v < 0 ? "q" : "p");
    }
  }
  p.px(7, 7, "b").px(8, 7, "b");
}, 0, 0);

icon("drum", "a", `
  ....qqqqqp....
  ..qqgg7ggfop..
  .qg777777ggfo.
  qg77777777ggfo
  qg7777777gggfo
  opgg777gggffon
  ljoppggffpooni
  k7jjjooonni7ii
  kj7jjjjjji7iii
  kjj7jjjjj7jiii
  qjjj7jjj7jjiin
  opjjj7j7jjiinn
  .npppj7jjoonm.
  ...nnooonnm...`);

icon("lamp", "I", `
  .....MLLK.....
  ....M....K....
  ....L....K....
  .....MLLK.....
  ...MLLLLKKJ...
  ..LnoopqoonK..
  ..LnopqqponK..
  ..Lop7777poK..
  ..Lop7777poK..
  ..LnopqqponK..
  ..LmnooonnmK..
  ...KKKKKJJJ...
  ..MLLLLKKKJJ..
  ..KKKKJJJJJJ..`);

icon("hook", "a", `
  ..qo....76666.
  .qppo.....766.
  .qo.po...6.66.
  .qo..poo5..66.
  .qo...opo...5.
  .qo.7..poo....
  .qo.7.7.no....
  .qo.7.7.no....
  .qo.7.7no.....
  .qo.7.7no.....
  .qo.7.no......
  .qo.7no.......
  .qoonno.......
  ..nnnn........`);

icon("chime", "C", `
  ......66......
  .....6..5.....
  ....6....5....
  .H77777777776.
  7HHGGGGGGGGFFE
  .FFEEEEEEEEED.
  ..5...5...5...
  .7GF.7GF.7GF..
  .7GE.7GE.7GE..
  .HGE.HGE.HGE..
  .HGE.HGE.HGE..
  .GFE.HGE.GFE7.
  ..E..HGE..E777
  .....GFE....7.`);

icon("mirror", "I", `
  ....MMLLLK....
  ...MLGGGGKK...
  ..MLGHH7GFKJ..
  ..MGHH77GFFJ..
  ..LGH77GFFFJ..
  ..LG77GFF7FJ..
  ..LG7GFF7FEJ..
  ..LGGFF7FEEJ..
  ..KLFF7FEEJJ..
  ...KLFFEEJJ...
  ....KqppoJ....
  ......LK......
  ......LK......
  ......KJ......`);

icon("horn", "a", `
  .qo......qqqo.
  .qo.....qpmmmo
  .po....qpmhhmo
  .qo....qpmhhmo
  .qo...lkpommnn
  .qpo..kkjponn.
  .qpo..qpkjin..
  .qppoqppooin..
  .oqpppppoonn..
  ..qqppppoon...
  ..oqpppoonn...
  ...ooooonn....
  ....nnnnm.....`, 1, 2);

icon("flippers", "x", (p) => {
  // One swim fin: a dark hole for the foot, a flat blade and a notch at its end.
  p.poly([[4, 8], [8, 4], [15, 8], [16, 10], [13, 11], [12, 13], [10, 16], [8, 15]], "z");
  p.line(8, 4, 15, 8, "B").line(8, 5, 15, 9, "A").line(4, 8, 8, 15, "B").line(5, 8, 9, 15, "A");
  p.line(7, 7, 12, 11, "A").line(7, 8, 11, 12, "y").line(10, 8, 13, 10, "y").line(7, 10, 9, 13, "y");
  p.ellipse(5, 5, 3.4, 3.4, "A").ellipse(4.6, 4.6, 3, 3, "B").ellipse(5.2, 5.2, 2.6, 2.6, "A").ellipse(4.6, 4.6, 1.6, 1.6, "1");
  p.line(4, 9, 9, 4, "o").line(5, 9, 9, 5, "n").px(8, 4, "p").px(9, 4, "p");
}, 0, 0);

icon("gloves", "a", `
  .....fe.fe....
  ..fe.fd.fd.fe.
  ..fd.fd.fd.fd.
  ..fdcfdcfdcfd.
  ..feefeefeedc.
  fe.feeeeeeddc.
  feefeeeeeeddc.
  .eeeeeeeeeddc.
  ..deeeeeeddc..
  ...deeeedddc..
  ...ccccccccc..
  ...qppjkkpoo..
  ...ppojjipon..
  ...onnnnnnnm..`);

const SCARF = `
  ....BAAAAz....
  ..BAAAAAAzzz..
  .BAAz1111yAzz.
  .BAz111111yzz.
  .AAAzy11yyzzy.
  ..AAAAAAAzzy..
  ...zAAAAzyy...
  ....yBAzzAz...
  ....BAzy.AAz..
  ...BAAz..zAAz.
  ...AAAz...AAz.
  ..BAAz....zAAz
  ..AAzy.....Azy
  ..B.A......A.z`;
icon("scarf1", "x", SCARF);
icon("scarf2", "h", (p) => p.text(SCARF, 1, 1).swap("yzAB", "ijkl").text(`
  ..........p.
  .pp.......op
  .oop........`, 4, 11));
icon("scarf3", "I", (p) => p.text(SCARF, 1, 1).swap("yzAB", "JKLM").text(`
  .....p........
  .p........p...
  ..............
  .p........o...
  ..............
  ....p...o.....
  ..............
  ..........p...
  ....p.........
  ...........p..
  ....p.........
  ...........p..
  ..pppo.....po.
  ..p.p......p.o`, 1, 1));

// ---------------------------------------------------------------- keys, maps and life

// The keys are notes: the bow is the head and the teeth are the flags.
icon("key", "1", `
  ...7665...
  ..766554..
  .765..554.
  .76....54.
  .765..554.
  ..765554..
  ...6654...
  ....65....
  ....65....
  ....65....
  ....76655.
  ....75.44.
  ....7665..
  ....65.4..`, 3);
icon("bosskey", "a", `
  ......qp......
  ..q..qppo..o..
  ..qp.qppo.oo..
  ..qpppppppoo..
  ...qplkjpoo...
  ...qpkkjpoo...
  ...qpjjipon...
  ....qpppon....
  ......qo......
  ......po......
  ......pooo....
  ......pn.on...
  ......pooon...
  ......on......`);

icon("map", "b", (p) => {
  const top = [1, 1, 2, 2, 3, 2, 2, 1, 1, 0, 0, 1, 1, 2];
  for (let x = 0; x < 14; x++) {
    const shaded = x > 4 && x < 9;
    p.rect(x + 1, top[x] + 1, 1, 11, shaded ? "f" : "V").px(x + 1, top[x] + 1, shaded ? "g" : "7").px(x + 1, top[x] + 11, shaded ? "e" : "f");
  }
  p.text(`
    .uu...........
    uvvu.....EF...
    .uu.....EEF...
    .......EE.....
    ..c...EE......
    ....c...j..j..
    ......c.kjj...
    .........jj...
    ........k..j..`, 1, 3);
});

icon("compass", "a", (p) => {
  disc(p, 7.5, 8, 6.8, (d, angle, dx, dy) => (d > 5.4 ? (dx + dy < -3 ? "q" : dx + dy < 2 ? "p" : dx + dy < 6 ? "o" : "n") : d > 4.6 ? "f" : "V"));
  p.rect(6, 0, 4, 2, "o").rect(7, 0, 2, 1, "p").px(9, 1, "n");
  p.text(`
    ....d....
    ......jk.
    .....jkj.
    ....jkj..
    d..E7k..d
    ..EFE....
    .EFE.....
    .FE......
    ....d....`, 3, 4);
});

const HEART = `
  ..jjj....jjj..
  .jkkkj..jkkkj.
  jkl7kkjjkkkkkj
  jk77kkkkkkkkji
  jkl7kkkkkkkkji
  jkkkkkkkkkkjji
  jkkkkkkkkkkjji
  .jkkkkkkkkjji.
  ..jkkkkkkjji..
  ...jkkkkjji...
  ....jkkjji....
  .....jjji.....
  ......ji......`;
icon("heart_piece", "a", `
  ..qpp....qpo..
  .qplkp..qp22o.
  qplkkkoop2222n
  qpl7kkk322222n
  qpkkkkk322222n
  qpkkkjj322222n
  opjjjjj322222n
  .op3333322222.
  ..op222222on..
  ...op2222on...
  ....op22on....
  .....oonn.....
  ......nn......`, 1, 2);
icon("heart_full", "h", (p) => p.text(HEART, 1, 2).text(`
  .7.
  777
  .7.`, 12, 1).px(13, 2, "7"));

// ---------------------------------------------------------------- bottles

const FLASK = `
  .....fedc.....
  .....edcc.....
  ....7HHGGF....
  .....HGGF.....
  .....HGGF.....
  ....H7GGGF....
  ...H7HGGGGF...
  ..HlllllkkkF..
  ..Gl7kkkkkjF..
  ..Gk7kkkkkjF..
  ..GkkkkkkjjF..
  ..FkkkkkjjjE..
  ...FkkjjjjE...
  ....FFFEEE....`;
icon("potion_red", "h", FLASK);
icon("potion_blue", "C", (p) => p.text(FLASK, 1, 1).swap("jkl", "DEF"));
icon("potion_gold", "b", (p) => p.text(FLASK, 1, 1).swap("jkl", "nop"));
icon("bottle", "C", (p) => p.text(FLASK, 1, 1).swap("jkl", "FGG").text(`
  .....H
  ....HG
  ...HG.
  ..HG..`, 5, 9));

icon("note_bag", "a", `
  ....e..e.e....
  ....fe.fed....
  .....fedc.....
  ....qpppoo....
  ....feeddc....
  ...feevvddc...
  ..feeevevddc..
  .feeeeveevddc.
  .feeeeveeeddc.
  .feewvveeeddc.
  .feevvueeeddc.
  .eeeuueeedddc.
  ..eeeeeedddc..
  ...dddddccc...`);

icon("record", "0", (p) => disc(p, 7.5, 7.5, 7, (d, angle) => {
  if (d < 1) return "7";
  if (d < 2.6) return angle > 0.4 && angle < 2.6 ? "o" : "p";
  if (d < 3.3) return "n";
  if (Math.cos(2 * (angle + 2.3)) > 0.8) return Math.round(d) % 2 ? "5" : "4";
  if (d > 6.4) return angle > -0.8 && angle < 2.4 ? "1" : "3";
  return Math.round(d) % 2 ? "2" : "1";
}));

icon("cricket", "r", `
  w....w........
  .w....w....vv.
  ..w..w....vwuv
  ..vvvv....vuuv
  .vw77vv..vu..u
  .v707vwwwvu..u
  .vw7wvvwwuu..u
  .vvvvvwwvvuv.u
  ..vuvvvvvuuu.u
  ...uuuuuuttt.t
  ...t..t..t..tt
  ..tt.tt.tt....`, 1, 2);

icon("letter", "b", `
  7777777777777g
  gVVVVVVVVVVVVf
  VgVVVVVVVVVVfe
  VVggVVVVVVffVe
  VVVVgVVVVfVVVe
  VVVVVgjjfVVVVe
  VVVVgjkkjfVVVe
  VVVgVjkkjVfVVe
  VVgVVijjiVVfVe
  VgVVVViiVVVVfe
  feeeeeeeeeeeee`, 1, 2);

icon("honey", "b", `
  ...Q7QQ7QQ....
  ..QQ7kk7kkj...
  ..7kk7kk7kj...
  ...jj7jj7j....
  ...qpppooo....
  ..qpppppooon..
  .qp7pppppooon.
  .p7pgggggfoon.
  .ppggooggfoon.
  .ppgooongfoon.
  .ppgooongfoon.
  .oopgnnggfnnn.
  ..ooofffonnn..
  ...nnnnnnnn...`);

icon("shell", "N", `
  .....QQQP.....
  ...QQ7PQQPO...
  ..Q7PQ7PQQPO..
  .Q7PQQ7PQQPQO.
  .QQPQQ7PQQPQPO
  Q7PQQQ7PQQQPQO
  Q7PQQQ7PQQQPQO
  QQPQQ7QPQQPPPO
  .QQPQQQPQQPQO.
  .PQPPQQPQPPPO.
  ..PQPQQPQPPO..
  ...PQPQPPPO...
  ..QQPPPPPOOO..
  ..PPPOOOOOON..`);

icon("fish", "C", `
  .....GGF......
  ....GFFFE.....
  ..HHGFFFFE..GF
  .HGGGGFFFEEGFE
  HG07GGFEFFFFE.
  GG00GFFFEFFE..
  G7GGGGFFFFFE..
  .7777GGFFEFFE.
  .o777777GF.FFE
  ..no777FE...FE
  .....GFE......`, 1, 2);

icon("gem", "N", `
  ...7QQQQQPP...
  ..77QQQPPPPO..
  .77QQQPPPPPOO.
  7QQQQPPPPPPOOO
  QQPPQPPPPOPOON
  .QPPQPPPPOPON.
  .QPPPQPPOPPON.
  ..QPPQPPOPON..
  ...QPPQOPON...
  ....QPQOPN....
  .....QPPN.....
  ......ON......`, 1, 2);

icon("feather", "D", `
  ..........H77.
  ........HH77H.
  ......HH777HG.
  .....H777H7GG.
  ....H777H7GGF.
  ...H777H77GF..
  ...H77H77GGF..
  ..H77H77GGF...
  ..H7H77GGF....
  .HHH7GGGF.....
  .GH7GGFF......
  .GGGFF........
  .6GF..........
  6.............`);

icon("page", "b", `
  .77777777777..
  .7VVVVVVVVVgf.
  .V5555515555f.
  .VV1VVV1VV1gf.
  .V515551551ef.
  .V11VV11V11gf.
  .V555555555ef.
  .7VVVV1111Vf..
  .V5515155155..
  .VV1V11V11gf..
  .V11555555f...
  .gVVVVVVVgf...
  ..fgVgffgVgf..
  ...gf....gf...`);

icon("sprocket", "1", (p) => {
  disc(p, 7.5, 7.5, 7.4, (d, angle, dx, dy) => {
    const tooth = Math.cos(angle * 8) > -0.1;
    if (d > (tooth ? 7.4 : 5.6)) return ".";
    if (d < 1.9) return ".";
    if (d < 2.9) return dx + dy < 0 ? "3" : "6";
    const light = -dx - dy;
    if (d > 4.9) return light > 4 ? "7" : light > -2 ? "5" : "4";
    return light > 3 ? "6" : light > -3 ? "5" : "4";
  });
});

icon("mushroom", "h", `
  .....lkkk.....
  ...lkk77kkj...
  ..lk7k77kkjj..
  .lk77kkkkk7ji.
  .kkkkkkkkk77j.
  kk7kkk77kkkjji
  k777kk77kkk7ji
  jk7kkkkkjjj7ji
  .jjjjjjjjjjii.
  ...iUVVVTTi...
  ....VVVUT.....
  ....7VVUTS....
  ...VVVVUTS....
  ....TTTTS.....`);

icon("flower", "N", (p) => {
  p.text(`
    ......u....
    vv...uu..vv
    vuvv.u.vvvu
    .uuuvuuvuu.
    ...uuuuut..`, 3, 10).outline("r");
  const petals = new Painter(16, 16).text(`
    ....QQQ....
    .Q.Q77QP.Q.
    Q7QQ7QQPQ7Q
    Q7QQQQPPQQP
    QQQPqppPQQP
    .PPqp7poPP.
    QQQPpooPQQQ
    Q7QPPoPQ7QP
    QQQQQQQQQPO
    .PPQ7QQP.O.
    ...QQPPO...`, 2, 1).outline("N");
  p.paste(petals.image, 0, 0);
}, 0, 0);

icon("pearl", "I", (p) => {
  p.ball(7.5, 8, 6, 6, "KLMMH7");
  p.px(5, 5, "7").px(4, 6, "7").px(5, 6, "7").px(6, 5, "7").px(4, 7, "H");
  p.line(9, 13, 11, 12, "Q").line(12, 11, 13, 9, "Q");
  p.text(`
    .7.
    777
    .7.`, 12, 1);
});

icon("coal", "0", `
  .....3443.....
  ....345331....
  ...34553311...
  ..3355332111..
  ..23332211k1..
  .332221k1ko13.
  34432111k13443
  45533211134553
  45533211334332
  3533221k133221
  333221ko122211
  .2221kok12211.
  ..21111.1111..`, 1, 2);

icon("snowglobe", "C", `
  ....HGGGGF....
  ..HG77FFFFGE..
  .HG7FFF7FFFGE.
  .G7FF7FFFFF7E.
  GFFFFFkjFFFFGE
  GF7FFkjjjF7FGE
  GFFFkjjjjiFFGE
  G7FF7VUUT7FFGE
  GFFF77V4T777GE
  .H77777777777.
  .FH7777777HGE.
  ..deeeeeedcb..
  .deffeeeeddcb.
  .ccccccccbbbb.`);

icon("lamp_oil", "b", `
  .....fdcb.....
  .....edcb.....
  ....q7ppoo....
  .....qpon.....
  ...qqpppoonn..
  ..q7pppppooon.
  ..q7ppkppooon.
  ..qppkkkpooon.
  ..qpplkqkooon.
  ..ppkqqqkonon.
  ..ppkq7qkonnn.
  ..pppkqkoonnn.
  ..ooooooonnnm.
  ...nnnnnnnmm..`);

icon("baton", "a", `
  ............77
  ...........776
  ..........776.
  .........776..
  ........776...
  .......776....
  ......776.....
  .....776......
  ...pq76.......
  ..gfpo........
  .gffeo........
  gffeec........
  feeddc........
  .dccc.........`);

icon("ticket", "b", `
  ..........qp..
  ........qppppo
  ......qppppppo
  ....qppbppppo.
  ..qppppbbppppo
  qpppppbpbppppo
  .ppppbbppppon.
  qppppbbppon...
  .pppppppon....
  .oppppon......
  .nppon........
  ..nn..........`, 1, 2);

icon("crown", "b", `
  ......q7......
  ......pp......
  q7....po....q7
  pp...qpon...po
  .q...qppo...p.
  .qp.qpppon.po.
  .qppqpppoopoo.
  .qpppppppooon.
  .qp7kpFGpAnon.
  .qpkjpEFozyon.
  .ppppppppooon.
  .pppppoooonnn.
  .ponnnnnnnnmn.
  ..nnnnmmmmmm..`);
function charm(id, field, shade, art) {
  defineSprite(`charm_${id}`, {
    size: [16, 16],
    frames: {
      idle: (p) => {
        p.text(`
          .pp.
          p..o`, 6, 0);
        disc(p, 7.5, 8, 6.7, (d, angle, dx, dy) => {
          if (d > 5.1) return dx + dy < -5 ? "q" : dx + dy < 1 ? "p" : dx + dy < 6 ? "o" : "n";
          return dx + dy < -4.6 || (d > 4.4 && dx + dy < 0) ? shade : field;
        });
        p.outline("a").text(art, 4, 4);
      },
    },
  });
}
charm("a", "i", "h", `
  .ll..kk.
  l7kkkkkj
  lkkkkkkj
  kkkkkkjj
  .kkkkjj.
  ..kkjj..
  ...jj...`);
charm("b", "D", "C", `
  ...GG...
  ...G7G..
  ...G.GG.
  ...G..F.
  ...G....
  .GGG....
  G7GF....
  .FF.....`);
charm("c", "t", "s", `
  ......77
  .....776
  ....776.
  p..776..
  op766...
  .oo5....
  .con....
  c..o....`);
charm("d", "E", "D", `
  .qppppo.
  .q7jj7o.
  .p7jj7o.
  .pjjjjo.
  .p7jj7n.
  .o7jj7n.
  ..o77n..
  ...on...`);
charm("e", "u", "t", `
  ..gff...
  ..fee...
  ..fee...
  ..feee..
  ..feeeeg
  .7eeeeee
  77ccccc.
  ..aa..a.`);
charm("f", "K", "J", `
  ........
  ..7777..
  .7G11G7.
  77Gz1177
  .7GzzG7.
  ..7777..
  ...HH...
  ........`);
charm("g", "c", "b", `
  ..qqpp..
  .qpoopo.
  qpo7qopo
  qpoqpopo
  ppopponn
  opopponn
  .opoonn.
  ..onnn..`);
charm("h", "J", "I", `
  ...qp...
  ...qp...
  .q7qppo.
  qqqqppoo
  .qqpppo.
  ..qppo..
  .qp.oon.
  .p....n.`);
charm("i", "3", "2", `
  ..ggg...
  .ggf...7
  ggf.....
  ggf.....
  ggf...7.
  gggf..f.
  .ggggff.
  ..ffff..`);
charm("j", "D", "C", `
  p..qq..o
  .p....o.
  ...qp...
  q.q7po.o
  q.qppo.o
  ...oo...
  .o....n.
  o..oo..n`);
charm("k", "2", "1", `
  ...k....
  ..kk..k.
  ..kok.k.
  .kkook..
  .kopookk
  kkoqpokj
  .kopqoj.
  ..koojj.`);
charm("l", "y", "x", `
  ...HG...
  ...HG...
  ..HGGF..
  .H7GGFF.
  .H7GGFF.
  .HGGFFE.
  .GGFFFE.
  ..FFEE..`);
charm("m", "s", "r", `
  .....wvv
  ...wwvuv
  ..wvvuvu
  .wvvuvvu
  .vvuvvu.
  .vuvvuu.
  .uuuuu..
  u.......`);
charm("n", "J", "I", `
  ....qqp.
  ...qqp..
  ..qqp...
  .q7qqpp.
  ...qqp..
  ..qqp...
  ..qp....
  .qp.....`);
charm("o", "O", "N", `
  ..7776..
  .777766.
  70077006
  70077006
  77700766
  .777666.
  ..7676..
  ..6565..`);
charm("p", "z", "y", `
  ..HHHH..
  .H....H.
  H..HH..H
  H.H..H.H
  H.H.HH.H
  H.H....H
  .H.HHHH.
  ..H.....`);

// ---------------------------------------------------------------- the six Voices

const TURN = Math.PI * 2;

/** A soft body that glows from its inside. The ramp goes from the edge to the core. */
function glow(p, cx, cy, rx, ry, ramp, lx = -0.25, ly = -0.3) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const level = 1 - Math.hypot(dx - lx, dy - ly) / 1.36;
      p.px(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(level * ramp.length)))]);
    }
  }
}

/** The tail of a spirit: it gets thinner and waves with the frame. */
function tail(p, cx, y0, y1, width, step, ramp) {
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / (y1 - y0);
    const x = cx + Math.sin(t * 3.4 + (step * TURN) / 4) * 2.2 * t;
    const half = (width / 2) * (1 - t) ** 0.8;
    for (let i = Math.round(x - half); i <= Math.round(x + half); i++) {
      p.px(i, y, ramp[i < x - half * 0.4 ? 2 : i < x + half * 0.5 ? 1 : 0]);
    }
  }
}

/** Two or more small lights that travel around a spirit. */
function sparks(p, cx, cy, rx, ry, step, count, colours) {
  for (let i = 0; i < count; i++) {
    const angle = ((i + step / 4) / count) * TURN;
    const x = cx + Math.cos(angle) * rx, y = cy + Math.sin(angle) * ry;
    p.px(x, y, colours[0]);
    if ((i + step) % 2 === 0) p.px(x - 1, y, colours[1]).px(x + 1, y, colours[1]).px(x, y - 1, colours[1]).px(x, y + 1, colours[1]);
  }
}

const BOB = [0, -1, -1, 0];

/** A Voice with 4 frames. body paints it, and what comes back is painted after the outline. */
function voice(id, ink, body) {
  const frame = (step) => (p) => {
    const after = body(p, step, BOB[step]);
    p.outline(ink);
    after?.();
  };
  defineSprite(`voice_${id}`, {
    size: [24, 24],
    frames: { idle0: frame(0), idle1: frame(1), idle2: frame(2), idle3: frame(3) },
    anims: { idle: { frames: ["idle0", "idle1", "idle2", "idle3"], rate: 10 } },
  });
}

// Bass: large, blue and slow, with the scroll of a double bass on its head.
voice("bass", "C", (p, step, bob) => {
  tail(p, 11.5, 17 + bob, 22, 9, step, "DEF");
  glow(p, 11.5, 12.5 + bob, 9, 7.4, "DEEFFG");
  p.text(`
    .GFFE.
    GF.EED
    GF.F.D
    .F.EED
    ...FE.
    ...FE.`, 9, 1 + bob);
  return () => {
    p.text(`
      1111....1111
      G117....G117
      .11......11.`, 6, 10 + bob);
    p.text(`
      .1....1.
      ..1111..`, 8, 14 + bob);
    p.text(`
      C......C
      .C....C.
      C......C`, 8, 17 + bob);
    sparks(p, 11.5, 12, 11, 9, step, 2, "HF");
  };
});

// Drums: a hot head with a drum skin on top, and sticks that take turns.
voice("drums", "h", (p, step, bob) => {
  tail(p, 11.5, 17 + bob, 22, 8, step, "ijk");
  glow(p, 11.5, 13 + bob, 8, 6.4, "ijjkkl");
  p.text(`
    ..pppppppppo..
    .pggg777ggggo.
    pgg777777gggfo
    oggg7777ggggfn
    .ooggggggggon.
    ...noooooon...`, 5, 5 + bob);
  const left = step === 1 ? 1 : -1, right = step === 3 ? 1 : -1;
  p.line(3, 9 + left * 2, 7, 6 + left, "e").px(7, 6 + left, "7").px(8, 6 + left, "7").px(2, 10 + left * 2, "l").px(3, 10 + left * 2, "k").px(2, 11 + left * 2, "k").px(3, 11 + left * 2, "j");
  p.line(20, 9 + right * 2, 16, 6 + right, "e").px(16, 6 + right, "7").px(15, 6 + right, "7").px(20, 10 + right * 2, "l").px(21, 10 + right * 2, "k").px(20, 11 + right * 2, "k").px(21, 11 + right * 2, "j");
  return () => {
    p.text(`
      00....00
      .00..00.
      .07..07.
      .00..00.`, 8, 11 + bob);
    p.text(`
      0777770
      .0lll0.`, 8, 16 + bob);
    if (step === 1) p.px(6, 3, "q").px(9, 2, "q").px(12, 3, "p");
    if (step === 3) p.px(17, 3, "q").px(14, 2, "q").px(11, 3, "p");
  };
});

// Harmony: three notes of a chord that move as one.
voice("harmony", "r", (p, step) => {
  const up = (i) => (step === i ? -1 : 0);
  const note = (x, y, rx, ry, ramp, ink) => {
    const head = new Painter(24, 24);
    glow(head, x, y, rx, ry, ramp);
    p.paste(head.outline(ink).image, 0, 0);
  };
  tail(p, 11.5, 17, 22, 9, step, "tuv");
  p.ellipse(11.5, 17, 5, 2, "u");
  note(6, 14 + up(1), 5, 4.8, "yzzAAB", "x");
  note(17, 14 + up(3), 5, 4.8, "tuuvvw", "s");
  note(11.5, 8 + up(2), 5.6, 5.4, "vvwwwq", "s");
  p.text(`
    .w.v
    w.vv
    .vu.`, 10, up(2));
  return () => {
    const face = (x, y, mouth) => p.px(x - 2, y, "0").px(x - 2, y + 1, "0").px(x + 1, y, "0").px(x + 1, y + 1, "0").px(x, y + 3, "0").px(x - 1, y + 3, mouth);
    face(6, 13 + up(1), "0");
    face(18, 13 + up(3), "0");
    face(12, 7 + up(2), "j");
    sparks(p, 11.5, 11, 10.8, 10, step, 3, "qw");
  };
});

// Pads: a calm cloud that hardly moves, with closed eyes.
voice("pads", "D", (p, step, bob) => {
  const slow = [0, 0, 1, 1][step];
  tail(p, 6, 16, 21 + (step % 2), 5, step, "FGH");
  tail(p, 12, 17, 23, 6, step + 1, "FGH");
  tail(p, 18, 16, 20 + ((step + 1) % 2), 5, step + 2, "FGH");
  p.ellipse(5.5, 13 + slow, 4.5, 4, "G").ellipse(18, 13 + slow, 4.5, 4, "F").ellipse(11.5, 10 + slow, 7, 6, "G");
  glow(p, 5.5, 12.5 + slow, 4, 3.4, "GHH7");
  glow(p, 17.8, 12.5 + slow, 4, 3.4, "FGGH");
  glow(p, 11.5, 10 + slow, 6.6, 6, "GGHH77");
  p.rect(5, 14 + slow, 13, 3, "H").rect(6, 17, 12, 1, "G");
  return () => {
    p.text(`
      D..D...D..D
      .DD.....DD.`, 6, 11 + slow);
    p.text(`
      QQ.D.D.QQ
      ....D....`, 7, 14 + slow);
    sparks(p, 11.5, 9, 9, 7.5, step, 2, "7F");
  };
});

// Echo: a ghost and its copies, each one fainter.
voice("echo", "I", (p, step, bob) => {
  const reach = [2, 3, 4, 3][step];
  // Each copy is only a line, and the ones far away are darker.
  for (const [distance, colour] of [[reach * 2, "J"], [reach, "K"]]) {
    for (const side of [-1, 1]) {
      const ghost = new Painter(24, 24);
      glow(ghost, 11.5 + side * distance, 11 + bob, 6.4 - distance * 0.2, 7 - distance * 0.3, "0");
      tail(ghost, 11.5 + side * distance, 15 + bob, 22 - distance, 10, step, "000");
      const { image } = ghost;
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
        if (image.get(x, y) && !(image.get(x - 1, y) && image.get(x + 1, y) && image.get(x, y - 1) && image.get(x, y + 1))) p.px(x, y, colour);
      }
    }
  }
  const main = new Painter(24, 24);
  tail(main, 11.5, 15 + bob, 22, 10, step, "KLM");
  glow(main, 11.5, 11 + bob, 6.4, 7, "KLLMM7");
  main.outline("I");
  return () => {
    p.paste(main.image, 0, 0);
    p.text(`
      00...00
      70...70
      00...00
      00...00`, 8, 9 + bob);
    p.text(`
      .00.
      0PP0
      .00.`, 10, 14 + bob);
  };
});

// Lead: a small golden bird of fire that sings.
voice("lead", "m", (p, step, bob) => {
  const flap = [0, -2, -1, 1][step];
  p.poly([[8, 14 + bob], [1, 9 + bob + flap], [2, 15 + bob + flap], [5, 18 + bob]], "o");
  p.poly([[16, 14 + bob], [23, 9 + bob + flap], [22, 15 + bob + flap], [19, 18 + bob]], "n");
  p.line(2, 10 + bob + flap, 8, 14 + bob, "q").line(21, 10 + bob + flap, 16, 14 + bob, "p");
  tail(p, 11.5, 17 + bob, 23, 8, step, "nop");
  glow(p, 11.5, 12.5 + bob, 6.4, 6.6, "nooppq7");
  p.text(`
    ......q...
    ..p..qp...
    ..qp.qp.p.
    .pqpqppqo.
    ..pqqpppo.`, 7, 2 + bob);
  return () => {
    p.text(`
      00...00
      07...07
      00...00`, 8, 10 + bob);
    p.text(`
      .00.
      0ll0
      0jj0
      .00.`, 10, 14 + bob).px(7, 13 + bob, "l").px(15, 13 + bob, "l").px(8, 13 + bob, "l").px(16, 13 + bob, "l");
    sparks(p, 11.5, 11, 10.6, 9.6, step, 3, "7q");
  };
});

/**
 * A small Voice for the strip at the top. idle1 is brighter, for the beat, and off is the
 * shape of a Voice that is still missing.
 */
function voicelet(id, ink, dark, bright, art) {
  defineSprite(`voicelet_${id}`, {
    size: [10, 10],
    frames: {
      idle0: art,
      idle1: (p) => p.text(art, 0, 0).swap(dark, bright),
      off: (p) => {
        const shape = new Painter(10, 10).text(art, 0, 0).image;
        for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) if (shape.get(x, y)) p.px(x, y, shape.get(x, y) === C[ink] ? "3" : "2");
      },
    },
    anims: { idle: { frames: ["idle1", "idle0", "idle0", "idle0"], rate: 8 } },
  });
}

voicelet("bass", "C", "DEFG", "EFGH", `
  ..CCC.....
  .CGFFC....
  .CGCFC....
  ..CCFCCC..
  .CGFFFEEC.
  CGFFFFFEEC
  CF00FF00EC
  CFFFFFFEDC
  .CEFFEEDC.
  ..CCCCCC..`);
voicelet("drums", "h", "ijkl", "jkl7", `
  ..hhhhhh..
  .hgg77gfh.
  hqg7777goh
  hloqpoonjh
  hk0kkkk0jh
  hk00kk00ih
  hkkkkkjjih
  .hk7777jh.
  ..hjjjih..
  ...hhhh...`);
voicelet("harmony", "r", "zuvwA", "AvwqB", `
  ...rrrr...
  ..rqwwvr..
  ..rw0v0r..
  ..rwvvvr..
  .rrrvvrrr.
  rBArrrrwvr
  rA0A0rv0u0
  rAAzrrvvur
  .rzr..rur.
  ..r....r..`);
voicelet("pads", "D", "FGH", "GH7", `
  ....DDD...
  ..DDH77DD.
  .DH77777GD
  DH7777777D
  D7DD77DD7D
  DQQ7777QQD
  DGH7DD7HFD
  .DGGHHGFD.
  ..DDFGDD..
  ....DD....`);
voicelet("echo", "I", "KLM", "LM7", `
  ..IIIIII..
  .IMMMLLKI.
  IMM7MLLLKI
  IM0MM0LLKI
  IM0MM0LLKI
  IMMMMLLKKI
  .IM00LLKI.
  ..ILLLKI..
  ...ILKI...
  ....II....`);
voicelet("lead", "m", "nop", "opq", `
  ...m..m...
  ..mqmmqm..
  ..mqpppom.
  .mqqppppom
  .mq0pp0pom
  .mp0pp0oom
  .mpp00ppnm
  ..mopponm.
  ...monnm..
  ....mmm...`);

// ---------------------------------------------------------------- the strip at the top

const HUD_HEART = `
  .000.000.
  0lkk0kkj0
  0l7kkkkj0
  0kkkkkjj0
  .0kkkjj0.
  ..0kjj0..
  ...0j0...
  ....0....`;
defineSprite("hud_heart", {
  size: [9, 8],
  frames: {
    full: HUD_HEART,
    half: (p) => p.text(HUD_HEART, 0, 0).text(`
      ....
      223.
      2223
      2223
      223.
      23..
      3...`, 5, 0).px(4, 2, "2").px(4, 3, "2").px(4, 4, "2").px(4, 5, "2").px(4, 6, "3"),
    empty: (p) => p.text(HUD_HEART, 0, 0).swap("jkl7", "3223"),
  },
});
defineSprite("hud_note", {
  size: [7, 8],
  frames: {
    idle: `
      ..000..
      ..0w00.
      ..0vwv0
      ..0v0v0
      .00v00.
      0wvv0..
      0vuu0..
      .000...`,
  },
});
defineSprite("hud_key", {
  size: [8, 8],
  frames: {
    idle: `
      ..0000..
      .076650.
      .060050.
      .065540.
      ..0650..
      ..06550.
      ..06500.
      ..0000..`,
  },
});
defineSprite("hud_drum", {
  size: [8, 8],
  frames: {
    idle: `
      .000000.
      0gg77gg0
      0qggggo0
      0kqppoj0
      0k7jj7i0
      0kj77ji0
      0oponnm0
      .000000.`,
  },
});
defineSprite("hud_beat", {
  size: [9, 9],
  frames: {
    beat0: `
      ....q....
      ....q....
      ..qp7pq..
      ..p777p..
      qq77777qq
      ..p777p..
      ..qp7pq..
      ....q....
      ....q....`,
    beat1: `
      .........
      ....p....
      ...ppp...
      ..pq7qp..
      .pp777pp.
      ..pq7qp..
      ...ppp...
      ....p....
      .........`,
    beat2: `
      .........
      .........
      ....o....
      ...opo...
      ..opqpo..
      ...opo...
      ....o....
      .........
      .........`,
    beat3: `
      .........
      .........
      .........
      ....n....
      ...non...
      ....n....
      .........
      .........
      .........`,
  },
  anims: { idle: { frames: ["beat0", "beat1", "beat2", "beat3"], rate: 6 } },
});
