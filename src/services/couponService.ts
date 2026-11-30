export interface RedeemCouponResponse {
  ok: boolean;
  offer_type?: 'FREE_COFFEE' | 'PIZZA_DISCOUNT' | string;
  fullName?: string;
  error?: string;
}

/**
 * Supabase Edge Function URL for Coupon Redemption (Fresher Party Promotion)
 * 
 * PLACEHOLDER: Replace <SUPABASE_PROJECT> with your actual Supabase project reference ID
 * Example: https://xyzcompany.functions.supabase.co/redeem-coupon
 */
export const SUPABASE_COUPON_ENDPOINT = 'https://college-party-pass.lovable.app/api/public/redeem-coupon';

/**
 * Calls the external Supabase Edge Function to redeem a Fresher Party promotion coupon.
 * This does NOT write to any local Firestore collections.
 * 
 * @param code The coupon code entered by cashier/customer
 * @param staffName Staff / cashier processing the redemption
 * @returns Promise<RedeemCouponResponse>
 */
export async function redeemCoupon(
  code: string,
  staffName: string = 'Staff'
): Promise<RedeemCouponResponse> {
  const sanitizedCode = (code || '').trim();
  const sanitizedStaff = (staffName || 'Staff').trim();

  if (!sanitizedCode) {
    return {
      ok: false,
      error: 'Please enter a valid coupon code.',
    };
  }

  try {
    const res = await fetch(SUPABASE_COUPON_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        code: sanitizedCode,
        staffName: sanitizedStaff,
      }),
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.error('Coupon redemption network/fetch error:', err);
    return {
      ok: false,
      error: 'Unable to verify coupon — check connection',
    };
  }
}
