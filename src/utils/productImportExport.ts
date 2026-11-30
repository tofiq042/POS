import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { Product, ProductImportRow, ProductImportValidationSummary } from '../types/productTypes';

/**
 * Export products array to Excel (.xlsx) file
 */
export function exportProductsToExcel(
  products: Product[],
  fileName: string = 'Batchelors_Cafe_Products.xlsx'
): void {
  const data = products.map((p) => ({
    product_id: p.id,
    product_name: p.name,
    category: p.category,
    price: p.price,
    veg: p.isVeg ? 'Yes' : 'No',
    available: p.isAvailable !== false ? 'Yes' : 'No',
    description: p.description || '',
    image_url: p.imageUrl || '',
    image_public_id: p.imagePublicId || '',
    image_provider: p.imageProvider || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);

  // Set column widths for readability
  worksheet['!cols'] = [
    { wch: 12 }, // product_id
    { wch: 30 }, // product_name
    { wch: 20 }, // category
    { wch: 10 }, // price
    { wch: 8 },  // veg
    { wch: 10 }, // available
    { wch: 40 }, // description
    { wch: 50 }, // image_url
    { wch: 35 }, // image_public_id
    { wch: 15 }, // image_provider
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');

  XLSX.writeFile(workbook, fileName);
}

/**
 * Export products array to CSV (.csv) file
 */
export function exportProductsToCSV(
  products: Product[],
  fileName: string = 'Batchelors_Cafe_Products.csv'
): void {
  const data = products.map((p) => ({
    product_id: p.id,
    product_name: p.name,
    category: p.category,
    price: p.price,
    veg: p.isVeg ? 'Yes' : 'No',
    available: p.isAvailable !== false ? 'Yes' : 'No',
    description: p.description || '',
    image_url: p.imageUrl || '',
  }));

  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generate a downloadable Excel Import Template with Sample Products and an Instructions Sheet
 */
export function downloadProductImportTemplate(): void {
  const templateData = [
    {
      product_id: 'P001',
      product_name: 'Hazelnut Cold Coffee',
      category: 'Cold Coffee',
      price: 55,
      veg: 'Yes',
      available: 'Yes',
      description: 'Rich hazelnut infused chilled coffee',
      image_url: 'https://res.cloudinary.com/batchelors-cafe/image/upload/v1/sample/hazelnut-coffee.jpg',
    },
    {
      product_id: 'P002',
      product_name: 'Cheese Garlic Bread',
      category: 'Garlic Bread',
      price: 79,
      veg: 'Yes',
      available: 'Yes',
      description: 'Toasted baguette loaded with garlic butter and melted mozzarella',
      image_url: '',
    },
    {
      product_id: 'P003',
      product_name: 'Peri Peri Fries',
      category: 'Fries',
      price: 69,
      veg: 'Yes',
      available: 'Yes',
      description: 'Crispy golden potato fries tossed in spicy peri peri seasoning',
      image_url: '',
    },
  ];

  const instructionData = [
    { Field: 'product_id', Required: 'Yes', Description: 'Unique product ID (e.g. P001, m1). If matching existing ID, updates existing product.' },
    { Field: 'product_name', Required: 'Yes', Description: 'Display title of the food/beverage item.' },
    { Field: 'category', Required: 'Yes', Description: 'Menu Category (e.g. Cold Coffee, Garlic Bread, Burgers, Pizzas, Sandwiches).' },
    { Field: 'price', Required: 'Yes', Description: 'Numeric price in INR (e.g. 55, 79.50). Do not include currency symbols.' },
    { Field: 'veg', Required: 'Yes', Description: 'Values: Yes / No (or True / False). Default is Yes.' },
    { Field: 'available', Required: 'No', Description: 'Values: Yes / No. Default is Yes.' },
    { Field: 'description', Required: 'No', Description: 'Short appetizing description for customer QR menu.' },
    { Field: 'image_url', Required: 'No', Description: 'Direct HTTPS image URL (Cloudinary or web). Leave blank if no image is available.' },
  ];

  const templateSheet = XLSX.utils.json_to_sheet(templateData);
  templateSheet['!cols'] = [
    { wch: 12 },
    { wch: 25 },
    { wch: 18 },
    { wch: 10 },
    { wch: 8 },
    { wch: 10 },
    { wch: 45 },
    { wch: 45 },
  ];

  const instructionsSheet = XLSX.utils.json_to_sheet(instructionData);
  instructionsSheet['!cols'] = [
    { wch: 15 },
    { wch: 10 },
    { wch: 70 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, templateSheet, 'Template');
  XLSX.utils.book_append_sheet(workbook, instructionsSheet, 'Instructions');

  XLSX.writeFile(workbook, 'Batchelors_Cafe_Menu_Import_Template.xlsx');
}

/**
 * Validate an Image URL string
 */
export function isValidImageUrl(url?: string): boolean {
  if (!url || typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
    return false;
  }
  // Check for valid format / domain
  return true;
}

/**
 * Parse and validate an imported Excel (.xlsx, .xls) or CSV file
 */
export async function parseAndValidateProductFile(
  file: File,
  existingProducts: Product[],
  restaurantId: string = 'batchelors_cafe'
): Promise<ProductImportValidationSummary> {
  const existingMap = new Map(existingProducts.map((p) => [p.id.toLowerCase().trim(), p]));

  let rawRows: any[] = [];

  const fileNameLower = file.name.toLowerCase();

  if (fileNameLower.endsWith('.csv')) {
    const text = await file.text();
    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
    rawRows = parsed.data as any[];
  } else {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    rawRows = XLSX.utils.sheet_to_json(worksheet);
  }

  const validRows: ProductImportRow[] = [];
  const invalidRows: ProductImportRow[] = [];
  let missingImageCount = 0;
  let createCount = 0;
  let updateCount = 0;

  rawRows.forEach((row, index) => {
    const rowNumber = index + 2; // Accounting for 1-based index and header row
    const errors: string[] = [];
    const warnings: string[] = [];

    // Helper to get case-insensitive column keys
    const getVal = (keys: string[]) => {
      for (const k of keys) {
        if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
          return String(row[k]).trim();
        }
      }
      return '';
    };

    let productId = getVal(['product_id', 'id', 'productId', 'ID', 'Product ID', 'Item ID']);
    const productName = getVal(['product_name', 'name', 'productName', 'Product Name', 'Item Name', 'Title']);
    const category = getVal(['category', 'Category', 'cat']);
    const priceStr = getVal(['price', 'Price', 'Rate', 'rate', 'cost', 'MRP']);
    const vegStr = getVal(['veg', 'isVeg', 'Veg', 'Vegetarian', 'IsVeg']).toLowerCase();
    const availStr = getVal(['available', 'isAvailable', 'Available', 'IsAvailable']).toLowerCase();
    const description = getVal(['description', 'Description', 'desc', 'Notes']);
    const rawImageUrl = getVal(['image_url', 'imageUrl', 'image', 'Image URL', 'Image', 'Image Link']);

    // Validations
    if (!productName) {
      errors.push('Product Name is required.');
    }

    if (!category) {
      errors.push('Category is required.');
    }

    const priceNum = parseFloat(priceStr.replace(/[^0-9.]/g, ''));
    if (isNaN(priceNum) || priceNum < 0) {
      errors.push(`Price must be a valid positive number (got: "${priceStr || 'empty'}").`);
    }

    // Auto-generate Product ID if missing
    if (!productId && productName) {
      productId = `P_${Date.now().toString().slice(-4)}_${Math.floor(Math.random() * 1000)}`;
      warnings.push(`Auto-assigned ID "${productId}".`);
    }

    const isVeg = !(vegStr === 'no' || vegStr === 'false' || vegStr === 'non-veg' || vegStr === 'nonveg');
    const isAvailable = !(availStr === 'no' || availStr === 'false' || availStr === 'unavailable');

    let finalImageUrl: string | undefined = undefined;
    if (rawImageUrl) {
      if (isValidImageUrl(rawImageUrl)) {
        finalImageUrl = rawImageUrl;
      } else {
        warnings.push(`Invalid image URL ("${rawImageUrl.slice(0, 30)}..."). Will be ignored.`);
        missingImageCount++;
      }
    } else {
      missingImageCount++;
    }

    const isExisting = productId ? existingMap.has(productId.toLowerCase().trim()) : false;
    const actionType: 'create' | 'update' = isExisting ? 'update' : 'create';

    const importRow: ProductImportRow = {
      rowNumber,
      productId: productId || `P_${index + 1}`,
      productName: productName || `Unnamed Item ${index + 1}`,
      category: category || 'General',
      price: isNaN(priceNum) ? 0 : priceNum,
      isVeg,
      isAvailable,
      description,
      imageUrl: finalImageUrl,
      isValid: errors.length === 0,
      errors,
      warnings,
      actionType,
    };

    if (errors.length === 0) {
      validRows.push(importRow);
      if (actionType === 'create') createCount++;
      else updateCount++;
    } else {
      invalidRows.push(importRow);
    }
  });

  return {
    totalRows: rawRows.length,
    validRows,
    invalidRows,
    createCount,
    updateCount,
    missingImageCount,
  };
}

/**
 * Convert validated import rows into Product model records ready to save
 */
export function convertImportRowsToProducts(
  rows: ProductImportRow[],
  restaurantId: string = 'batchelors_cafe'
): Product[] {
  return rows.map((r) => ({
    id: r.productId,
    restaurantId,
    name: r.productName,
    category: r.category,
    price: r.price,
    isVeg: r.isVeg,
    isAvailable: r.isAvailable,
    description: r.description,
    imageUrl: r.imageUrl,
    imageProvider: r.imageUrl ? 'custom_url' : undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
}
