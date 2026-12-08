import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./helpers/load-ts.mjs";

const { galleryPhotoComparisons, galleryRenders, visibleGalleryRenders, isReferenceOnlyGalleryPhoto } = loadTs("lib/constants/gallery-renders.ts");
const { galleryTrayCutout, galleryTrayWorkImage, galleryWorkInspectionImage } = loadTs("lib/constants/gallery-tray-cutouts.ts");
const photoDraft = loadTs("lib/catalog/photo-draft.ts");
const { draftCatalogFormFromPhoto } = photoDraft;

test("ready final photos start private review records, while excluded and ambiguous images cannot", () => {
  assert.equal(galleryRenders.length, 53);
  const slugs = new Set();
  for (const photo of galleryRenders) {
    const draft = draftCatalogFormFromPhoto(photo);
    if (["06", "27", "30"].includes(photo.number)) {
      assert.equal(draft, null);
      continue;
    }
    assert.ok(draft, `photo ${photo.number} needs a category`);
    assert.equal(draft.image_path, photo.src);
    assert.deepEqual(draft.gallery, [{ src: photo.src, alt: photo.title }]);
    assert.equal(draft.category_id, photo.categoryId);
    assert.equal(draft.status, "review");
    assert.equal(draft.gallery_placement_verified, false);
    assert.equal(draft.stand_image_path, photo.src.replace("/final-renders/", "/tray-cutouts/"));
    assert.equal(slugs.has(draft.slug), false);
    slugs.add(draft.slug);
  }
});

test("ambiguous pendants and their derivatives stay out of public views while old receipts retain their labels", () => {
  const { readArchiveReference } = loadTs("lib/account/inquiry-receipts.ts");
  assert.deepEqual(galleryPhotoComparisons.map(({ candidate, reference }) => [candidate.number, reference.number]), [["27", "26"], ["30", "23"]]);
  for (const { candidate, reference } of galleryPhotoComparisons) {
    assert.ok(visibleGalleryRenders.includes(reference));
    assert.ok(!visibleGalleryRenders.includes(candidate));
    const cutout = galleryTrayCutout(candidate).src;
    for (const path of [candidate.src, cutout, galleryTrayWorkImage(cutout), galleryWorkInspectionImage(candidate.src)]) {
      assert.equal(isReferenceOnlyGalleryPhoto(path), true);
    }
    assert.deepEqual(readArchiveReference(`درخواست سفارش اثر آرشیو «${candidate.title}» (عکس ${candidate.number})\n\nیادداشت مشتری`), {
      title: candidate.title,
      number: candidate.number,
    });
  }
});

test("precisely matched photos prefill the month and description without copying weight or price", () => {
  const { birthMonths } = loadTs("lib/constants/collections.ts");
  let populated = 0;
  for (const month of birthMonths) {
    for (const [photo, description] of [[month.braceletImage, month.bracelet], [month.constellationImage, month.constellation], [month.flowerImage, month.flowerPendant]]) {
      if (!photo) continue;
      const draft = draftCatalogFormFromPhoto(photo);
      assert.equal(draft.birth_month_id, month.id);
      assert.equal(draft.description, description);
      assert.equal(draft.display_price_rial, undefined);
      assert.deepEqual(draft.details, []);
      assert.equal(draft.status, "review");
      assert.equal(draft.gallery_placement_verified, false);
      populated++;
    }
  }
  assert.equal(populated, 29);
  for (const photo of galleryRenders.filter(({ status }) => status === "ready")) {
    const draft = draftCatalogFormFromPhoto(photo);
    if (!draft.birth_month_id) assert.equal(draft.description, "");
  }
  assert.equal(photoDraft.archiveMonthDossier({ ...birthMonths[0].flowerImage, src: "/images/ornova/unrelated.webp" }), null);
});

test("review classifies exact photo claims across cover, stand and gallery without double counting a work", () => {
  const photos = galleryRenders.filter((photo) => ["01", "02", "03", "06", "07"].includes(photo.number));
  const byNumber = Object.fromEntries(photos.map((photo) => [photo.number, photo]));
  const cover = { slug: "pin", name: "سنجاق", image_path: byNumber["01"].src, stand_image_path: null, gallery: [{ src: byNumber["01"].src }, { src: byNumber["07"].src }] };
  const stand = { slug: "pendant", name: "آویز", image_path: null, stand_image_path: byNumber["02"].src, gallery: [{ src: byNumber["07"].src }] };
  assert.equal(typeof photoDraft.reviewCatalogPhotos, "function");
  const review = photoDraft.reviewCatalogPhotos(photos, [cover, stand]);
  assert.deepEqual(review.available.map((photo) => photo.number), ["03"]);
  assert.deepEqual(review.excluded.map((photo) => photo.number), ["06"]);
  assert.deepEqual(review.assigned.map(({ photo, owners }) => [photo.number, owners.map(({ slug }) => slug)]),
    [["01", ["pin"]], ["02", ["pendant"]], ["07", ["pin", "pendant"]]]);
});

test("a legacy claim of duplicate photo 06 also keeps its byte-identical original 04 out of the unassigned queue", () => {
  const originals = galleryRenders.filter((photo) => ["04", "06"].includes(photo.number));
  const old = { slug: "old-ring", name: "انگشتر", image_path: originals[1].src, stand_image_path: null, gallery: [] };
  const review = photoDraft.reviewCatalogPhotos(originals, [old]);
  assert.deepEqual(review.available, []);
  assert.deepEqual(review.assigned.map(({ photo, owners }) => [photo.number, owners[0].slug]), [["04", "old-ring"]]);
  assert.deepEqual(review.excluded.map(({ number }) => number), ["06"]);
});

test("the recovered signets have review drafts with complete tray images and the duplicate stays out", () => {
  const [bull, dark] = ["04", "19"].map((number) => visibleGalleryRenders.find((photo) => photo.number === number));
  assert.ok(bull && dark);
  assert.equal(visibleGalleryRenders.some(({ number }) => number === "06"), false);
  assert.deepEqual([bull.height, dark.height], [762, 761]);
  for (const photo of [bull, dark]) {
    const draft = draftCatalogFormFromPhoto(photo);
    assert.equal(draft.image_path, photo.src);
    assert.ok(draft.stand_image_path);
    assert.equal(draft.status, "review");
    assert.equal(draft.gallery_placement_verified, false);
  }
});

test("a claim on an exact tray derivative keeps the source photo out of the unassigned queue", () => {
  const photo = galleryRenders.find(({ number }) => number === "02");
  const owner = { slug: "pendant", name: "آویز", image_path: null, stand_image_path: galleryTrayCutout(photo).src, gallery: [] };
  const review = photoDraft.reviewCatalogPhotos([photo], [owner]);
  assert.deepEqual(review.available, []);
  assert.deepEqual(review.assigned.map(({ photo: assigned, owners }) => [assigned.src, owners[0].slug]), [[photo.src, owner.slug]]);
});

test("the corrected stand and cutout are one assigned archive photo in the catalog", () => {
  const photo = galleryRenders.find(({ number }) => number === "19");
  const work = {
    ...draftCatalogFormFromPhoto(photo),
    image_path: galleryWorkInspectionImage(photo.src),
    stand_image_path: galleryTrayWorkImage(galleryTrayCutout(photo).src),
    gallery: [{ src: galleryWorkInspectionImage(photo.src), alt: photo.title }],
  };
  const review = photoDraft.reviewCatalogPhotos([photo], [work]);
  assert.deepEqual(review.available, []);
  assert.deepEqual(review.assigned.map(({ photo: assigned, owners }) => [assigned.src, owners[0].slug]), [[photo.src, work.slug]]);
  assert.equal(photoDraft.appendCatalogPhotoView(work, photo), null);
});

test("preparing one match keeps the month draft's identity and approval state", () => {
  const candidate = galleryRenders.find(({ number }) => number === "08");
  const confirmedOtherMonth = galleryRenders.find(({ number }) => number === "25");
  const ordinaryFlower = galleryRenders.find(({ number }) => number === "11");
  const form = {
    ...draftCatalogFormFromPhoto(candidate),
    slug: "birth-azar-pendants", name: "آویز آذر", birth_month_id: "azar", description: "کاملیا",
    gallery_placement_verified: true, image_path: null, stand_image_path: null, gallery: [],
  };
  const prepared = photoDraft.prepareBirthMonthPhoto(form, candidate);
  assert.equal(prepared.slug, form.slug);
  assert.equal(prepared.birth_month_id, "azar");
  assert.equal(prepared.description, "کاملیا");
  assert.equal(prepared.image_path, candidate.src);
  assert.equal(prepared.stand_image_path, galleryTrayCutout(candidate).src);
  assert.deepEqual(prepared.gallery, [{ src: candidate.src, alt: candidate.title }]);
  assert.equal(prepared.gallery_placement_verified, false);
  assert.equal(prepared.status, "review");
  assert.equal(photoDraft.prepareBirthMonthPhoto(form, confirmedOtherMonth), null);
  assert.equal(photoDraft.prepareBirthMonthPhoto(form, ordinaryFlower), null);
  assert.equal(photoDraft.prepareBirthMonthPhoto(prepared, candidate), null);
  assert.equal(form.image_path, null);
});

test("a compatible photo adds an extra view without changing the identity or review state", () => {
  const [anchor, extra, unrelated, duplicate] = ["01", "07", "03", "06"].map((number) => galleryRenders.find((photo) => photo.number === number));
  const input = { ...draftCatalogFormFromPhoto(anchor), name: "سنجاق‌سینهٔ نمونه" };
  assert.equal(typeof photoDraft.appendCatalogPhotoView, "function");
  const appended = photoDraft.appendCatalogPhotoView(input, extra);
  assert.equal(appended.slug, input.slug);
  assert.equal(appended.image_path, anchor.src);
  assert.equal(appended.status, "review");
  assert.deepEqual(appended.gallery.map((item) => item.src), [anchor.src, extra.src]);
  assert.equal(input.gallery.length, 1);
  assert.equal(photoDraft.appendCatalogPhotoView(appended, extra), null);
  assert.equal(photoDraft.appendCatalogPhotoView(input, unrelated), null);
  assert.equal(photoDraft.appendCatalogPhotoView(input, duplicate), null);
  assert.equal(photoDraft.appendCatalogPhotoView({ ...input, gallery: Array(12).fill(input.gallery[0]) }, extra), null);
});
