"use strict";

// All coordinates are on the canvas's 176 × 100 grid, including the poses.
const pixelRooms = {
  window: {
    wall: "#eaf3e4", trim: "#a9c5af", floor: "#d9e3cb", floorLine: "#c5d5ba",
    sky: "#d1e8ec", hill: "#abc9b3", leaves: "#8cad90", wood: "#a87b56", lightWood: "#d5ad78"
  },
  library: {
    wall: "#eee7da", trim: "#c5aa87", floor: "#e0d1b6", floorLine: "#cdbb9e",
    sky: "#d9e3ef", hill: "#b3c3cf", leaves: "#a1b7a9", wood: "#956950", lightWood: "#cea87c"
  },
  sunroom: {
    wall: "#f4ead5", trim: "#d7be94", floor: "#eadcbd", floorLine: "#decca5",
    sky: "#d5ebef", hill: "#b1d1b4", leaves: "#89b89e", wood: "#a77a57", lightWood: "#e4bd8a"
  }
};

const pixelOutfits = {
  everyday: { light: "#95ad80", mid: "#65865f", dark: "#486749", accent: "#e4d7a3" },
  hoodie: { light: "#a1b8cf", mid: "#6b89ad", dark: "#49668b", accent: "#e2e8ef" },
  varsity: { light: "#ce9e8d", mid: "#ac685d", dark: "#834d4b", accent: "#f3dec2" }
};

function paintPixelRoom(canvas, roomId = "window", outfitId = "everyday", pose = "thinking", frame = 0, reduced = false) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const room = pixelRooms[roomId];
  const clothes = pixelOutfits[outfitId];
  const ink = "#34483e";
  const white = "#fbf5dc";
  const skin = "#efb890";
  const skinShade = "#ce8e70";
  const skinLight = "#f8cda5";
  const outline = "#393a36";
  const hair = "#51403b";
  const rect = (color, x, y, width, height) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };

  function windowView(x, y, width, height) {
    rect(room.trim, x - 2, y - 2, width + 4, height + 5);
    rect(room.sky, x, y, width, height);
    rect("#edf6ee", x + 7, y + 9, 17, 3);
    rect("#edf6ee", x + 11, y + 7, 9, 2);
    rect("#edf6ee", x + width - 18, y + 15, 11, 2);
    for (let step = 0; step < 5; step++) {
      rect(room.hill, x + step * 4, y + height - 7 - step * 2, Math.max(0, width - step * 7), 7 + step * 2);
    }
    rect(room.leaves, x, y + height - 6, width, 6);
    rect(room.leaves, x + 4, y + height - 14, 7, 9);
    rect(room.leaves, x + width - 13, y + height - 11, 9, 6);
    rect(white, x + Math.floor(width / 2) - 1, y, 2, height);
    rect(white, x, y + Math.floor(height / 2), width, 2);
    rect(white, x - 4, y + height, width + 8, 2);
    rect(room.trim, x - 3, y + height + 2, width + 6, 2);
  }

  function plant(x, y, pot = "#c78a6d") {
    rect(room.leaves, x - 1, y - 13, 2, 14);
    rect("#587e63", x - 7, y - 9, 6, 3);
    rect("#709776", x + 1, y - 12, 6, 3);
    rect("#709776", x - 5, y - 15, 5, 4);
    rect("#587e63", x + 2, y - 6, 5, 3);
    rect(pot, x - 5, y, 11, 3);
    rect(pot, x - 4, y + 3, 9, 5);
    rect("#874e48", x + 3, y + 3, 2, 5);
  }

  function books(x, startY, rows) {
    for (let row = 0; row < rows; row++) {
      const y = startY + row * 17;
      rect("#b49772", x, y, 27, 16);
      rect("#9e815f", x + 2, y + 2, 23, 12);
      const colors = ["#718a78", "#cbab7c", "#b87968", "#e0ca9f", "#8298ae"];
      for (let book = 0; book < colors.length; book++) {
        const height = 7 + (book * 3 + row * 2) % 5;
        rect(colors[(book + row) % colors.length], x + 3 + book * 4, y + 14 - height, 3, height);
      }
      rect("#c8a47a", x - 1, y + 14, 29, 2);
    }
  }

  rect(room.wall, 0, 0, 176, 100);
  rect(room.floor, 0, 75, 176, 25);
  rect(room.trim, 0, 73, 176, 2);
  for (let row = 0; row < 3; row++) {
    rect(room.floorLine, 0, 80 + row * 8, 176, 1);
    for (let x = row * 13 + 4; x < 176; x += 38) rect(room.floorLine, x, 81 + row * 8, 1, 7);
  }

  if (roomId === "library") {
    books(8, 12, 3);
    books(141, 15, 3);
    windowView(47, 13, 38, 40);
    rect("#c1a790", 99, 14, 21, 17);
    rect("#f5e6c6", 101, 16, 17, 13);
    rect("#b48b6a", 105, 20, 9, 2);
    rect("#c7a582", 105, 24, 6, 1);
  } else if (roomId === "sunroom") {
    windowView(8, 6, 70, 50);
    windowView(91, 6, 75, 50);
    rect("#e7bc78", 26, 13, 7, 7);
    rect("#e7bc78", 24, 15, 11, 3);
    plant(154, 63, "#c78a6d");
    plant(163, 72, "#bf976a");
    plant(24, 66, "#d0a578");
  } else {
    windowView(13, 10, 58, 42);
    rect("#c9dcca", 79, 10, 3, 55);
    rect("#f5f2d8", 80, 10, 1, 55);
    rect("#adc6ad", 136, 20, 29, 2);
    rect("#c58c70", 138, 12, 4, 8);
    rect("#e1b979", 143, 9, 4, 11);
    rect("#7f9a86", 148, 14, 4, 6);
    plant(160, 12, "#cb997a");
    rect("#b8cdb5", 133, 34, 19, 16);
    rect("#f6efd9", 135, 36, 15, 12);
    rect("#92ae91", 137, 43, 11, 3);
    rect("#b1c6a5", 141, 40, 4, 4);
    plant(24, 65);
  }

  const sleeping = pose === "sleeping";
  const tapping = pose === "typing";
  const closedEyes = sleeping || (pose === "thinking" && frame);
  const jeans = "#566777";
  const jeansShade = "#435560";

  // Chair, seated legs, and torso share a continuous silhouette behind the desk.
  rect(room.floorLine, 48, 91, 94, 4);
  rect(room.floorLine, 52, 95, 83, 2);
  rect(ink, 129, 58, 6, 25);
  rect("#74978b", 131, 59, 3, 21);
  rect(ink, 117, 81, 19, 4);
  rect("#74978b", 119, 81, 15, 2);
  rect(ink, 132, 85, 2, 8);
  rect(ink, 119, 85, 2, 8);

  rect(outline, 116, 74, 15, 8);
  rect(jeansShade, 115, 77, 14, 5);
  rect(outline, 113, 81, 11, 5);
  rect(jeans, 114, 81, 10, 4);
  rect(outline, 111, 85, 8, 6);
  rect(jeansShade, 112, 85, 6, 5);
  rect(outline, 107, 90, 12, 4);
  rect("#e7e0cc", 108, 92, 10, 1);

  rect(outline, 115, 56, 12, 3);
  rect(outline, 112, 59, 19, 17);
  rect(outline, 115, 76, 15, 2);
  rect(clothes.mid, 114, 59, 14, 17);
  rect(clothes.dark, 126, 62, 3, 13);
  rect(clothes.light, 116, 60, 8, 3);
  rect(skinShade, 117, 53, 8, 7);
  rect(skin, 118, 54, 6, 5);
  rect(clothes.accent, 117, 60, 7, 1);
  if (outfitId === "hoodie") {
    rect(clothes.dark, 125, 57, 5, 6);
    rect(clothes.light, 126, 57, 3, 3);
    rect(clothes.accent, 119, 61, 1, 4);
    rect(clothes.accent, 122, 62, 1, 3);
  }
  if (outfitId === "varsity") {
    rect(clothes.accent, 117, 74, 11, 2);
    rect(clothes.accent, 123, 64, 3, 3);
  }

  // Draw the head on a local pixel grid so the sleeping pose stays connected at the neck.
  ctx.save();
  ctx.translate(sleeping ? 99 : 103, sleeping ? 36 : 30);
  rect(outline, 9, 0, 15, 2);
  rect(outline, 5, 2, 22, 2);
  rect(outline, 3, 4, 26, 4);
  rect(outline, 2, 8, 28, 12);
  rect(outline, 4, 20, 25, 4);
  rect(outline, 6, 24, 21, 2);
  rect(outline, 10, 26, 14, 1);

  rect(hair, 9, 1, 15, 2);
  rect(hair, 5, 3, 22, 2);
  rect(hair, 4, 5, 24, 5);
  rect(hair, 3, 9, 26, 6);
  rect(hair, 25, 13, 4, 9);
  rect("#75594d", 9, 3, 12, 2);
  rect("#75594d", 6, 5, 7, 2);
  rect("#654b41", 19, 5, 6, 2);
  rect("#654b41", 24, 7, 3, 3);

  rect(skinShade, 5, 10, 18, 12);
  rect(skinShade, 7, 22, 18, 2);
  rect(skinShade, 10, 24, 14, 2);
  rect(skinShade, 24, 15, 4, 6);
  rect(skin, 5, 11, 17, 9);
  rect(skin, 6, 20, 16, 2);
  rect(skin, 8, 22, 14, 2);
  rect(skinLight, 6, 12, 14, 4);
  rect(skinLight, 24, 15, 3, 3);
  rect(hair, 5, 8, 8, 3);
  rect(hair, 14, 8, 10, 2);
  rect(hair, 21, 10, 4, 4);
  rect(skinShade, 5, 18, 7, 2);
  rect(skin, 4, 17, 5, 2);

  const frames = "#544941";
  rect(frames, 4, 13, 6, 1);
  rect(frames, 3, 14, 1, 4);
  rect(frames, 10, 14, 1, 4);
  rect(frames, 4, 18, 6, 1);
  rect(frames, 13, 13, 7, 1);
  rect(frames, 12, 14, 1, 4);
  rect(frames, 20, 14, 1, 4);
  rect(frames, 13, 18, 7, 1);
  rect(frames, 10, 14, 3, 1);
  rect(frames, 21, 14, 4, 1);
  rect(outline, 5, 16, closedEyes ? 3 : 2, closedEyes ? 1 : 2);
  rect(outline, 14, 16, closedEyes ? 4 : 2, closedEyes ? 1 : 2);
  rect("#a56d59", 11, 22, sleeping ? 2 : 4, 1);
  if (!sleeping) rect("#a56d59", 14, 21, 1, 1);
  ctx.restore();

  // Desktop and laptop. The keyboard lines up with both animated hand positions.
  rect(ink, 50, 76, 71, 4);
  rect(room.lightWood, 49, 74, 73, 3);
  rect(room.wood, 51, 77, 69, 2);
  for (const x of [54, 114]) {
    const height = x === 54 ? 15 : 12;
    rect(ink, x, 79, 4, height);
    rect(room.wood, x + 1, 79, 2, height - 1);
  }
  rect(ink, 73, 57, 21, 2);
  rect(ink, 74, 59, 22, 5);
  rect(ink, 76, 64, 22, 7);
  rect("#8aa79b", 75, 59, 18, 2);
  rect("#789689", 76, 61, 19, 4);
  rect("#688b7f", 78, 65, 18, 5);
  rect("#baccbf", 85, 63, 2, 2);
  rect(ink, 78, 71, 34, 3);
  rect("#a9bbb0", 81, 71, 29, 1);
  rect("#b69f7a", 58, 72, 9, 2);
  rect(white, 59, 71, 8, 1);
  rect("#cd9968", 57, 66, 6, 4);
  rect("#a8785a", 63, 66, 2, 3);
  rect("#a8785a", 58, 69, 4, 1);
  rect("#e8bf82", 35, 44, 9, 2);
  rect("#c79664", 35, 46, 13, 3);
  rect("#f4d396", 38, 49, 10, 2);
  rect("#809586", 36, 48, 2, 23);
  rect("#668273", 32, 71, 11, 3);
  rect("#f3e7ad", 44, 53, 2, 3);

  // The elbow stays anchored as the arms trade key taps.
  const forward = tapping && frame === 1;
  const farHand = sleeping ? 109 : forward ? 102 : 104;
  const nearHand = sleeping ? 106 : forward ? 103 : 100;
  const farY = forward ? 69 : 68;
  const nearY = tapping && !forward ? 69 : 70;
  rect(clothes.dark, farHand + 5, farY, 116 - farHand, 3);
  rect(skinShade, farHand, farY, 6, 2);
  rect(clothes.dark, 116, 64, 10, 5);
  rect(clothes.mid, 116, 64, 8, 3);
  rect(clothes.dark, 112, 67, 12, 6);
  rect(clothes.mid, 112, 68, 11, 3);
  rect(clothes.dark, nearHand + 6, nearY, 112 - nearHand, 3);
  rect(outfitId === "varsity" ? clothes.accent : clothes.light, nearHand + 6, nearY, 112 - nearHand, 1);
  rect(skin, nearHand, nearY, 6, 2);
  rect(skinShade, nearHand + 1, nearY + 2, 5, 1);
  if (tapping && !reduced) rect("#efd289", nearHand - 2, 68, 1, 2);

  if (sleeping) {
    const z = ["#####", "...#.", "..#..", ".#...", "#####"];
    const lift = reduced ? 0 : frame * 2;
    z.forEach((row, y) => {
      [...row].forEach((pixel, x) => {
        if (pixel === "#") rect("#617c73", 128 + x, 28 + y - lift, 1, 1);
      });
    });
    if (!reduced && frame) {
      rect("#829b91", 137, 22, 3, 1);
      rect("#829b91", 138, 23, 1, 1);
      rect("#829b91", 137, 24, 3, 1);
    }
  }
}
