export const STORE_HOTLINE = process.env.NEXT_PUBLIC_STORE_HOTLINE?.trim();
export const STORE_ADDRESS = process.env.NEXT_PUBLIC_STORE_ADDRESS?.trim();
export const STORE_HOURS = process.env.NEXT_PUBLIC_STORE_HOURS?.trim();
export const STORE_CONTACT = STORE_HOTLINE ? `hotline ${STORE_HOTLINE}` : "cửa hàng";

