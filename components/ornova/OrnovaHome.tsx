import { VirtualGallery, type GalleryLocation } from "./VirtualGallery";
import { GalleryPhoneNotebook } from "./GalleryPhoneNotebook";
import type { Product } from "@/lib/constants/products";

export function OrnovaHome({ imageMode, galleryProducts, catalogUnavailable, catalogRequest, studioDraftOwner, initialLocation }: { imageMode: "offline" | "preview"; galleryProducts: Product[]; catalogUnavailable?: boolean; catalogRequest?: Promise<Product[] | null>; studioDraftOwner?: string | null; initialLocation?: GalleryLocation }) {
  return <VirtualGallery imageMode={imageMode} galleryProducts={galleryProducts} catalogUnavailable={catalogUnavailable} catalogRequest={catalogRequest} studioDraftOwner={studioDraftOwner} initialLocation={initialLocation}
    initialPhoneNotebook={initialLocation?.panel === "phone" ? <GalleryPhoneNotebook /> : undefined} />;
}
