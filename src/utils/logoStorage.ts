// Utility for managing Cafe Logo image upload, validation & local storage persistence

const LOGO_STORAGE_KEY = 'batchelors_cafe_logo_base64';

export const DEFAULT_BATCHELORS_LOGO = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 120" width="380" height="120">
  <g transform="translate(10, 10)">
    <!-- Straw -->
    <path d="M 52,5 L 60,5 L 50,32 L 42,32 Z" fill="#d97706" stroke="#000000" stroke-width="3" stroke-linejoin="round"/>
    <!-- Lid Top -->
    <rect x="22" y="28" width="56" height="6" rx="3" fill="#3a2212" stroke="#000000" stroke-width="3"/>
    <!-- Lid Base -->
    <path d="M 16,34 L 84,34 L 80,44 L 20,44 Z" fill="#d97706" stroke="#000000" stroke-width="3" stroke-linejoin="round"/>
    <!-- Cup Body -->
    <path d="M 22,44 L 32,102 C 33,105 38,108 50,108 C 62,108 67,105 68,102 L 78,44 Z" fill="#ffffff" stroke="#000000" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Brown Sleeve/Band -->
    <path d="M 25,62 L 28,84 L 72,84 L 75,62 Z" fill="#c07028" stroke="#000000" stroke-width="3"/>
    <!-- Circle Emblem on Sleeve -->
    <circle cx="50" cy="73" r="11" fill="#ffffff" stroke="#000000" stroke-width="2.5"/>
    <!-- Coffee Bean inside circle -->
    <ellipse cx="50" cy="73" rx="5.5" ry="3.5" fill="#c07028" transform="rotate(-35, 50, 73)" stroke="#000000" stroke-width="1.2"/>
    <path d="M 46,75 C 48,72 52,74 54,71" fill="none" stroke="#ffffff" stroke-width="1"/>
  </g>
  <!-- Text Batchelor's -->
  <text x="100" y="65" font-family="'Pacifico', 'Brush Script MT', 'Caveat', 'Segoe Script', cursive, sans-serif" font-size="48" font-weight="900" fill="#000000" font-style="normal">Batchelor's</text>
  <!-- Text CAFE -->
  <text x="180" y="102" font-family="'Arial Black', 'Impact', sans-serif" font-size="32" font-weight="900" fill="#000000" letter-spacing="3">CAFE</text>
</svg>
`)}`;

export interface LogoValidationResult {
  valid: boolean;
  error?: string;
}

export function validateLogoFile(file: File): LogoValidationResult {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];
  const maxSizeInBytes = 2 * 1024 * 1024; // 2MB limit

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: 'Invalid image format. Please upload PNG, JPEG, WEBP, or SVG.',
    };
  }

  if (file.size > maxSizeInBytes) {
    return {
      valid: false,
      error: 'File size exceeds 2MB limit. Please upload a smaller logo image.',
    };
  }

  return { valid: true };
}

export function getStoredLogo(): string {
  try {
    const saved = localStorage.getItem(LOGO_STORAGE_KEY);
    return saved || DEFAULT_BATCHELORS_LOGO;
  } catch (e) {
    console.error('Failed to read logo from localStorage', e);
    return DEFAULT_BATCHELORS_LOGO;
  }
}

export function saveStoredLogo(base64DataUrl: string): void {
  try {
    localStorage.setItem(LOGO_STORAGE_KEY, base64DataUrl);
  } catch (e) {
    console.error('Failed to save logo to localStorage', e);
  }
}

export function removeStoredLogo(): void {
  try {
    localStorage.removeItem(LOGO_STORAGE_KEY);
  } catch (e) {
    console.error('Failed to remove logo from localStorage', e);
  }
}

