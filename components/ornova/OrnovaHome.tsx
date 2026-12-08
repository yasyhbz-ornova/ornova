import { VirtualGallery, type GalleryLocation } from "./VirtualGallery";
import type { ReactNode } from "react";
import type { Product } from "@/lib/constants/products";

export function OrnovaHome({ imageMode, galleryProducts, catalogUnavailable, catalogRequest, studioDraftOwner, initialLocation, accountEntryForm }: { imageMode: "offline" | "preview"; galleryProducts: Product[]; catalogUnavailable?: boolean; catalogRequest?: Promise<Product[] | null>; studioDraftOwner?: string | null; initialLocation?: GalleryLocation; accountEntryForm?: ReactNode }) {
  return <VirtualGallery imageMode={imageMode} galleryProducts={galleryProducts} catalogUnavailable={catalogUnavailable} catalogRequest={catalogRequest} studioDraftOwner={studioDraftOwner} initialLocation={initialLocation} accountEntryForm={accountEntryForm} />;
}
