import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const ts = require("typescript");
function load(path, dependencies = {}) {
  const loaded = { exports: {} };
  const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  new Function("require", "exports", ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((name) => dependencies[name] ?? require(name), loaded.exports);
  return loaded.exports;
}
const { galleryTrayMask } = load("lib/constants/gallery-tray-masks.ts");
const tray = load("lib/constants/gallery-tray-cutouts.ts");
const renders = load("lib/constants/gallery-renders.ts", { "./gallery-tray-cutouts": tray });
const links = load("lib/catalog/gallery-product-link.ts", { "../constants/gallery-tray-cutouts": tray });
const { galleryTrayCutout } = tray;
const room = load("lib/constants/gallery-room-samples.ts", { "./gallery-renders": renders, "../catalog/gallery-product-link": links, "./gallery-tray-cutouts": tray });
const photo = "/images/ornova/catalog-media/12345678-1234-4234-8234-123456789abc.webp";
const product = { slug: "new-silver-ring", name: "انگشتر تازه", categoryId: "rings", publicationStatus: "published",
  galleryPlacementVerified: true, standImage: photo, roomPlacement: { src: photo, image: [994, 608], bounds: [50, 84, 893, 439] } };

test("reviewed catalog photos join the correct stand after the original final renders", () => {
  const originals = room.galleryRoomSamplesByCategory.rings;
  const samples = room.roomSamplesWithCatalog([product]);
  assert.deepEqual(samples.rings.slice(0, originals.length), originals);
  assert.equal(samples.rings.at(-1).src, photo);
  assert.equal(samples.rings.at(-1).productSlug, product.slug);
  assert.equal(samples.earrings.length, room.galleryRoomSamplesByCategory.earrings.length);
});

test("unreviewed, unpublished and stale stand-image placements cannot enter the rotation", () => {
  for (const changed of [{ galleryPlacementVerified: false }, { publicationStatus: "review" }, { standImage: "/images/ornova/other.webp" }]) {
    const samples = room.roomSamplesWithCatalog([{ ...product, ...changed }]);
    assert.equal(samples.rings.length, room.galleryRoomSamplesByCategory.rings.length);
  }
});

test("the showcase starts with the published collection, keeps one entry per work and retains the archive photos", () => {
  const original = room.galleryRoomSamplesByCategory.rings[0];
  const linked = { ...product, gallery: [{ src: original.src }] };
  const photographic = { ...product, slug: "silver-band", galleryPlacementVerified: false, roomPlacement: null, gallery: [] };
  const entries = room.galleryShowcaseEntries([photographic, linked]).rings;
  assert.deepEqual(entries.slice(0, 2).map((entry) => entry.product.slug), ["new-silver-ring", "silver-band"]);
  assert.equal(entries[0].sample.src, original.src);
  assert.equal(entries[1].sample, undefined);
  assert.equal(entries.filter((entry) => entry.sample?.src === original.src).length, 1);
  assert.equal(entries.filter((entry) => entry.product === null).length, room.galleryRoomSamplesByCategory.rings.length - 1);
});

test("the book can surface a published category without a physical display and never surfaces review drafts", () => {
  const published = { ...product, categoryId: "necklaces", roomPlacement: null, gallery: [] };
  const draft = { ...published, slug: "private-draft", publicationStatus: "review" };
  const entries = room.galleryShowcaseEntries([draft, published]);
  assert.deepEqual(entries.necklaces, [{ product: published }]);
  assert.ok(entries.earrings.length > 0);
});

test("an exact collection photograph locates its own tray position, even when it is another view of a published work", () => {
  const [primary, alternate] = room.galleryRoomSamplesByCategory.pendants;
  const work = { ...product, categoryId: "pendants", roomPlacement: null, gallery: [primary, alternate] };
  const archive = room.galleryShowcaseEntries([]);
  assert.equal(archive.pendants[room.findGalleryShowcasePhoto(archive, alternate).index].sample.src, alternate.src);
  const published = room.galleryShowcaseEntries([work]);
  assert.deepEqual(room.findGalleryShowcasePhoto(published, alternate), { categoryId: "pendants", index: 0 });
  assert.equal(room.findGalleryShowcasePhoto(published, { ...alternate, src: photo }), null);
  assert.equal(room.findGalleryShowcasePhoto(published, { ...alternate, categoryId: "rings" }), null);
});

test("a published exact tray cutout replaces its archive card without needing a second link in the photo gallery", () => {
  const original = room.galleryRoomSamplesByCategory.rings[0];
  const linked = { ...product, standImage: galleryTrayCutout(original).src, roomPlacement: null, gallery: [{ src: photo }] };
  const entries = room.galleryShowcaseEntries([linked]).rings;
  assert.equal(entries[0].sample?.src, original.src);
  assert.equal(entries.filter((entry) => entry.sample?.src === original.src).length, 1);
  assert.equal(entries.length, room.galleryRoomSamplesByCategory.rings.length);
  const review = room.galleryShowcaseEntries([{ ...linked, galleryPlacementVerified: false }]).rings;
  assert.ok(review.some((entry) => !entry.product && entry.sample.src === original.src));
});

test("Lapis Night and archive 15 share the same tray entry and original photograph", () => {
  const { getProductBySlug } = load("lib/constants/products.ts");
  const ring = getProductBySlug("lajvard-shab-ring");
  const archive = room.galleryRoomSamplesByCategory.rings.find(({ number }) => number === "15");
  const entries = room.trayVisibleShowcaseEntries([ring]);
  assert.equal(entries.rings.length, room.galleryRoomSamplesByCategory.rings.length);
  assert.equal(entries.rings[0].product.slug, ring.slug);
  assert.equal(entries.rings[0].sample.src, archive.src);
  assert.equal(room.showcaseEntryTrayImage(entries.rings[0]), archive.trayImage);
  assert.deepEqual(room.findGalleryShowcasePhoto(entries, archive), { categoryId: "rings", index: 0 });
});

test("a corrected seal-ring cutout and the archive stand lead to one dossier and one full photograph", () => {
  const sample = room.galleryRoomSamplesByCategory.rings.find(({ number }) => number === "19");
  const correctedTray = tray.galleryTrayWorkImage(sample.trayImage);
  const correctedDetail = tray.galleryWorkInspectionImage(sample.src);
  const work = { ...product, standImage: correctedTray, roomPlacement: null, gallery: [
    { src: correctedDetail, alt: "انگشتر مُهر از روبه‌رو" },
    { src: sample.trayImage, alt: "برش قدیمی سینی" },
  ] };
  const entries = room.trayVisibleShowcaseEntries([work]);
  assert.equal(entries.rings.length, room.galleryRoomSamplesByCategory.rings.length);
  assert.deepEqual(room.findGalleryShowcasePhoto(entries, sample), { categoryId: "rings", index: 0 });
  assert.equal(room.showcaseEntryTrayImage(entries.rings[0]), correctedTray);
  assert.deepEqual(room.showcaseInspectionPhotos(entries.rings[0]).map(({ src }) => src), [correctedDetail]);
});

test("the viewer opens the exact stand photo and offers only unique published views of that work", () => {
  const { getProductBySlug } = load("lib/constants/products.ts");
  const ring = getProductBySlug("lajvard-shab-ring");
  const sample = room.galleryRoomSamples.find(({ number }) => number === "15");
  const referenceOnly = renders.galleryRenders.find(({ src }) => renders.isReferenceOnlyGalleryPhoto(src));
  const rear = { src: photo, alt: "حلقه از پشت", label: "نمای پشت" };
  const gallery = [
    { src: sample.src, alt: "عکس تکراری روی استند" },
    { src: ring.standImage, alt: "برش سینی" },
    { src: referenceOnly.src, alt: "مرجع داخلی" },
    { src: "/images/ornova/gallery/final-renders/01-2ae32afd.webp", alt: "عکس کنار گذاشته‌شده" },
    rear,
    { ...rear, alt: "نمای تکراری پشت" },
  ];
  const stand = { src: sample.src, alt: ring.name, label: "روی استند" };
  const product = { ...ring, gallery };
  assert.deepEqual(room.showcaseInspectionPhotos({ sample, product }), [stand, { src: ring.image, alt: ring.name, label: "نمای اصلی" }, rear]);
  assert.deepEqual(room.showcaseInspectionPhotos({ sample, product: { ...product, publicationStatus: "review" } }), [stand]);
  assert.equal(room.showcaseInspectionPhotos({ sample, product: null }).length, 1);
});

test("an uploaded work opens its full main photo before supplemental views, even on an approved shelf", () => {
  const ring = load("lib/constants/products.ts").getProductBySlug("lajvard-shab-ring");
  const reference = renders.galleryRenders.find(({ src }) => renders.isReferenceOnlyGalleryPhoto(src));
  const rear = { src: photo, alt: "حلقه از پشت", label: "نمای پشت" };
  const cover = { src: ring.image, alt: ring.name, label: "نمای اصلی" };
  const product = { ...ring, gallery: [rear, { src: ring.standImage, alt: "برش سینی" }] };
  const mounted = { ...room.galleryRoomSamples[0], src: product.standImage, productSlug: product.slug };

  assert.deepEqual(room.showcaseInspectionPhotos({ product }), [cover, rear]);
  assert.deepEqual(room.showcaseInspectionPhotos({ product, sample: mounted }), [cover, rear]);
  assert.deepEqual(room.showcaseInspectionPhotos({ product: { ...product, image: reference.src }, sample: mounted }), [rear]);
});

test("the corrected Fibonacci stand renders show open connectors and retain their gallery identities", async () => {
  const readImage = (name) => sharp(fileURLToPath(new URL(`../public${name}`, import.meta.url)))
    .raw().toBuffer({ resolveWithObject: true });

  for (const number of ["08", "23", "24", "25", "26", "27", "28", "29", "30", "31"]) {
    const sample = renders.galleryRenders.find((work) => work.number === number);
    const original = galleryTrayCutout(sample);
    const reviewTray = tray.galleryTrayWorkImage(original.src);
    const reviewDetail = tray.galleryWorkInspectionImage(sample.src);
    assert.match(reviewTray, /fibonacci-connectors\/tray\//);
    assert.match(reviewDetail, /fibonacci-connectors\/detail\//);

    const [archive, revised, stand] = await Promise.all([
      readImage(original.src), readImage(reviewTray), readImage(reviewDetail),
    ]);
    assert.deepEqual(revised.info, archive.info);
    assert.deepEqual([stand.info.width, stand.info.height], [sample.width, sample.height]);

    const patchX = 336 - original.bounds[0];
    const patchY = 337 - original.bounds[1];
    const width = revised.info.width;
    for (let y = 0; y < revised.info.height; y++) {
      const rowStart = y * width * 4;
      for (let x = 0; x < width; x++) {
        const index = rowStart + x * 4;
        if (Math.hypot(x - patchX - 13.5, y - patchY - 13.5) < 12.2) continue;
        assert.equal(revised.data[index + 3], archive.data[index + 3]);
        if (archive.data[index + 3] > 0) {
          assert.equal(revised.data.readUInt32BE(index), archive.data.readUInt32BE(index));
        }
      }
    }
    const opening = ((patchY + 14) * width + patchX + 14) * 4;
    assert.ok(archive.data[opening + 3] > 240);
    assert.equal(revised.data[opening + 3], 0);

    const velvet = (351 * stand.info.width + 350) * stand.info.channels;
    assert.ok(stand.data[velvet + 2] > stand.data[velvet] + 20, "Blue velvet is visible through the opening");
  }
});

test("the revised seal ring has a smaller black face and retains its original outer silhouette", async () => {
  const sample = room.galleryRoomSamples.find(({ number }) => number === "19");
  const original = galleryTrayCutout(sample);
  const revised = room.showcaseEntryTrayImage({ product: null, sample });
  assert.match(revised, /signet-19\/tray\//);
  assert.match(tray.galleryWorkInspectionImage(sample.src), /signet-19\/detail\//);

  const loadImage = (name) => sharp(fileURLToPath(new URL(`../public${name}`, import.meta.url)))
    .raw().toBuffer({ resolveWithObject: true });
  const [before, after] = await Promise.all([loadImage(original.src), loadImage(revised)]);
  assert.deepEqual(after.info, before.info);

  const { width, height } = before.info;
  const [left, top] = original.bounds;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = 4 * (y * width + x);
      assert.equal(after.data[offset + 3], before.data[offset + 3]);
      if (before.data[offset + 3] > 0 && Math.hypot(x + left - 498, (y + top - 220) * .982) >= 159.5) {
        assert.equal(after.data.readUInt32BE(offset), before.data.readUInt32BE(offset));
      }
    }
  }
  const darkPixels = ({ data }) => {
    let count = 0;
    for (let x = 310; x < 685; x++) {
      const offset = 4 * ((220 - top) * width + x - left);
      if ((data[offset] + data[offset + 1] + data[offset + 2]) / 3 < 54) count++;
    }
    return count;
  };
  const fraction = darkPixels(after) / darkPixels(before);
  assert.ok(fraction > .8 && fraction < .9, `Updated black face width ratio: ${fraction}`);
});

test("the silver finishes retain the stone pixels and remove only dark blue cutout spill", async () => {
  const loadImage = (name) => sharp(fileURLToPath(new URL(`../public${name}`, import.meta.url)))
    .raw().toBuffer({ resolveWithObject: true });
  const stonesByWork = {
    "03": [[112, 91], [111, 171], [359, 91], [359, 171]],
    "17": [[150, 277], [425, 277], [292, 640]],
    "22": [],
  };
  for (const [number, stones] of Object.entries(stonesByWork)) {
    const sample = room.galleryRoomSamples.find((work) => work.number === number);
    const cutout = galleryTrayCutout(sample);
    const finishPath = room.showcaseEntryTrayImage({ sample, product: null });
    assert.match(finishPath, /silver-finishes\/tray\//);
    assert.match(tray.galleryWorkInspectionImage(sample.src), /silver-finishes\/detail\//);

    const [before, after] = await Promise.all([loadImage(cutout.src), loadImage(finishPath)]);
    assert.deepEqual(after.info, before.info);
    for (const [x, y] of stones) {
      const offset = (y * before.info.width + x) * 4;
      assert.equal(before.data[offset + 3], 255);
      assert.equal(after.data.readUInt32BE(offset), before.data.readUInt32BE(offset));
    }

    let alphaChanges = 0;
    let originalWarmth = 0;
    let revisedWarmth = 0;
    for (let index = 0; index < before.data.length; index += 4) {
      const [r, g, b, alpha] = before.data.subarray(index, index + 4);
      if (alpha !== after.data[index + 3]) {
        assert.ok(after.data[index + 3] < alpha && b >= r + 7 && b >= g + 7 && r < 57 && g < 63);
        alphaChanges++;
      }
      if (alpha === 255 && r - b > 9 && r - g < 37 && g > 65) {
        originalWarmth += r - b;
        revisedWarmth += after.data[index] - after.data[index + 2];
      }
    }
    assert.ok(revisedWarmth < originalWarmth * .9, number);
    if (number === "03") assert.ok(alphaChanges > 2_000);
    else assert.equal(alphaChanges, 0);
  }
});

test("withheld tray photos stay in the historical index and a replacement can appear in the gallery", () => {
  const historical = room.galleryRoomSamples.find(({ number }) => number === "01");
  const withheld = {
    ...product, slug: "silent-vase-pin", categoryId: "brooches-pins", roomPlacement: null, gallery: [historical],
    standImage: "/images/ornova/gallery/products/goldan-khamoosh-stand-cutout-preview-v1.webp",
  };
  const visible = room.trayVisibleShowcaseEntries([withheld]);
  assert.ok(!visible["brooches-pins"].some((entry) => entry.product?.slug === withheld.slug || entry.sample?.number === "01"));
  assert.equal(room.findGalleryShowcasePhoto(visible, historical), null);
  const updated = room.trayVisibleShowcaseEntries([{ ...withheld, standImage: photo }]);
  assert.ok(updated["brooches-pins"].some((entry) => entry.product?.slug === withheld.slug));
});

test("tray cutouts cover the six displays and match their precise original photos", () => {
  const samples = room.galleryRoomSamples;
  assert.equal(samples.length, 50);
  assert.equal(new Set(samples.map((sample) => sample.categoryId)).size, 6);
  for (const sample of samples) {
    const mask = galleryTrayMask(sample);
    const cutout = galleryTrayCutout(sample);
    assert.ok(cutout, sample.src);
    assert.equal(galleryTrayMask({ ...sample, src: photo }), null);
    assert.equal(galleryTrayCutout({ ...sample, src: photo }), null);
    if (mask) assert.deepEqual(cutout.bounds, mask.viewBox.split(" ").map(Number), sample.src);
    const [left, top, width, height] = cutout.bounds;
    assert.ok(left >= 0 && top >= 0 && width > 0 && height > 0);
    assert.ok(left + width <= sample.image[0] && top + height <= sample.image[1]);
  }
});

test("distinct visible archive works have distinct titles in the book and on the tray", () => {
  const photos = renders.visibleGalleryRenders;
  assert.equal(new Set(photos.map(({ title }) => title)).size, photos.length);
  const sampleTitles = new Map(room.galleryRoomSamples.map(({ number, title }) => [number, title]));
  for (const { number, title } of photos) {
    assert.equal(sampleTitles.get(number), title, number);
  }
  const entries = room.trayVisibleShowcaseEntries([]);
  for (const { candidate, reference } of renders.galleryPhotoComparisons) {
    assert.equal(room.findGalleryShowcasePhoto(entries, candidate), null);
    assert.ok(room.findGalleryShowcasePhoto(entries, reference));
  }
});

test("both signet faces extend above their stand in the corrected crops", () => {
  const rings = room.galleryRoomSamplesByCategory.rings;
  for (const number of ["04", "19"]) {
    const photo = rings.find((sample) => sample.number === number);
    const crop = galleryTrayCutout(photo);
    assert.ok(crop.bounds[1] <= photo.bounds[1] - 150);
    assert.ok(crop.bounds[1] + crop.bounds[3] > photo.bounds[1]);
  }
  assert.equal(rings.some(({ number }) => number === "06"), false);
});

test("the violet and blue stones remain visible on the flower tray images", async () => {
  for (const [number, centerX, centerY] of [["26", 81, 391], ["27", 81, 391], ["28", 80, 392]]) {
    const sample = renders.galleryRenders.find((photo) => photo.number === number);
    const cutout = galleryTrayCutout(sample);
    const source = fileURLToPath(new URL(`../public${cutout.src}`, import.meta.url));
    const { data, info } = await sharp(source).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.channels, 4);
    for (let y = centerY - 15; y <= centerY + 15; y++) {
      for (let x = centerX - 15; x <= centerX + 15; x++) {
        if (Math.hypot(x - centerX, y - centerY) <= 15) {
          assert.equal(data[4 * (y * info.width + x) + 3], 255, `photo ${number} at ${x},${y}`);
        }
      }
    }
  }
});

test("each transparent tray image retains the original RGB of every visible pixel", async () => {
  const asset = (src) => fileURLToPath(new URL(`../public${src}`, import.meta.url));
  for (const sample of room.galleryRoomSamples) {
    const cutout = galleryTrayCutout(sample);
    if (!cutout) continue;
    const [left, top, width, height] = cutout.bounds;
    const [original, { data, info }] = await Promise.all([
      sharp(asset(sample.src)).extract({ left, top, width, height }).removeAlpha().raw().toBuffer(),
      sharp(asset(cutout.src)).raw().toBuffer({ resolveWithObject: true }),
    ]);
    assert.deepEqual([info.width, info.height, info.channels], [width, height, 4], sample.src);
    let visiblePixels = 0;
    for (let pixel = 0; pixel < width * height; pixel++) {
      const offset = pixel * 4;
      if (!data[offset + 3]) continue;
      const sourceOffset = pixel * 3;
      if (data[offset] !== original[sourceOffset] || data[offset + 1] !== original[sourceOffset + 1] || data[offset + 2] !== original[sourceOffset + 2]) {
        assert.fail(`${sample.src} differs from the original at pixel ${pixel}`);
      }
      visiblePixels++;
    }
    assert.ok(visiblePixels > 0 && visiblePixels < width * height, sample.src);
  }
});

test("the horizontal lapis image preserves the original photo's alpha and visible color", async () => {
  const directory = new URL("../public/images/ornova/gallery/products/", import.meta.url);
  const source = fileURLToPath(new URL("lajvard-shab-stand-cutout-preview-v1.webp", directory));
  const horizontal = fileURLToPath(new URL("lajvard-shab-tray-horizontal-v2.webp", directory));
  const [original, result] = await Promise.all([
    sharp(source).rotate(270).raw().toBuffer({ resolveWithObject: true }),
    sharp(horizontal).raw().toBuffer({ resolveWithObject: true }),
  ]);
  assert.deepEqual([result.info.width, result.info.height, result.info.channels], [original.info.width, original.info.height, 4]);
  for (let index = 3; index < result.data.length; index += 4) {
    assert.equal(result.data[index], original.data[index]);
    if (result.data[index] > 0) assert.equal(result.data.readUInt32BE(index - 3), original.data.readUInt32BE(index - 3));
  }
});

test("tray masks retain the pictured stone facets and chain while removing the blue stand edge", async () => {
  const checks = [
    { number: "07", transparent: [[12, 140], [11, 160], [35, 128]], visible: [[18, 200], [50, 160]] },
    { number: "08", transparent: [[43, 68], [40, 74]], visible: [[110, 503], [81, 392]] },
    { number: "21", transparent: [[125, 35]], visible: [[25, 44], [260, 47]] },
    { number: "40", transparent: [[490, 210]], visible: [[145, 283], [405, 284], [475, 221]] },
  ];
  for (const { number, transparent, visible } of checks) {
    const sample = room.galleryRoomSamples.find((photo) => photo.number === number);
    const cutout = galleryTrayCutout(sample);
    const image = fileURLToPath(new URL(`../public${cutout.src}`, import.meta.url));
    const { data, info } = await sharp(image).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.channels, 4);
    const alpha = (x, y) => data[4 * (y * info.width + x) + 3];
    for (const [x, y] of transparent) assert.equal(alpha(x, y), 0, number);
    for (const [x, y] of visible) assert.ok(alpha(x, y) >= 230, number);
  }
});

test("the photographed earring pair and constellation sets rotate on their matching displays", () => {
  assert.ok(room.galleryRoomSamplesByCategory.earrings.some(({ number }) => number === "32"));
  assert.ok(room.galleryRoomSamplesByCategory.pendants.some(({ number }) => number === "13"));
  for (const number of ["33", "34", "35", "36", "37", "38", "39"]) {
    assert.ok(room.galleryRoomSamplesByCategory["jewelry-sets"].some((sample) => sample.number === number));
  }
});

test("the crowned tooth with a back pin belongs to the brooch display", () => {
  const photo = renders.visibleGalleryRenders.find(({ number }) => number === "02");
  assert.equal(photo.categoryId, "brooches-pins");
  assert.equal(photo.title, "سنجاق‌سینهٔ دندان تاج‌دار");
  const trays = room.trayVisibleShowcaseEntries([]);
  assert.ok(trays["brooches-pins"].some(({ sample }) => sample.number === photo.number && sample.src === photo.src));
  assert.ok(!trays.pendants.some(({ sample }) => sample.number === photo.number));
});

test("the archive shows the CAD-matched scales of justice under its corrected title", () => {
  const photo = room.galleryRoomSamplesByCategory["brooches-pins"].find(({ number }) => number === "18");
  assert.equal(photo.title, "نشان سینهٔ ترازوی عدالت");
});
