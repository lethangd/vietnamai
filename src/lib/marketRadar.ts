export type Warranty = "stated" | "none" | "unknown";
export type Offer = {
  name: string;
  duration: string;
  currency: string;
  fromPrice: boolean;
  price: string;
  seller: string;
  warrantyStatus: Warranty;
  warranty: string;
  source: string;
  postedAt: string;
  link: string | null;
  text: string;
};

export type OfferFilters = {
  currency: string;
  duration: string;
  warranty: Warranty | "";
  fromPrice: boolean;
  search: string;
  sort: "lowest" | "highest" | "newest";
};

export function getOfferView(offers: Offer[], filters: OfferFilters) {
  const search = filters.search.trim().toLocaleLowerCase("vi");
  const filtered = offers.filter((offer) =>
    offer.currency === filters.currency && offer.fromPrice === filters.fromPrice &&
    (!filters.duration || (offer.duration || "Chưa ghi") === filters.duration) &&
    (!filters.warranty || offer.warrantyStatus === filters.warranty) &&
    (!search || `${offer.name} ${offer.seller} ${offer.source}`.toLocaleLowerCase("vi").includes(search))
  );
  const difference = (a: Offer, b: Offer) => Number(a.price) - Number(b.price);
  const newest = (a: Offer, b: Offer) => b.postedAt.localeCompare(a.postedAt);
  const byPrice = filtered.sort((a, b) => difference(a, b) || newest(a, b));
  const lowest = byPrice[0];
  const lowestWithWarranty = byPrice.find((offer) => offer.warrantyStatus === "stated");
  const max = byPrice.at(-1)?.price;
  const highest = byPrice.find((offer) => offer.price === max);

  if (filters.sort === "highest") byPrice.sort((a, b) => difference(b, a) || newest(a, b));
  if (filters.sort === "newest") byPrice.sort(newest);
  return { rows: byPrice, lowest, lowestWithWarranty, highest };
}
