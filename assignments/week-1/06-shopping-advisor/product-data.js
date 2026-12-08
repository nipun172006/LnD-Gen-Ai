export const products = Object.freeze([
  { id: 1, name: 'Lenovo IdeaPad', category: 'laptop', price: 45000, stock: 8, ram: '8GB' },
  { id: 2, name: 'ASUS Vivobook', category: 'laptop', price: 55000, stock: 5, ram: '16GB' },
  { id: 3, name: 'MacBook Air', category: 'laptop', price: 90000, stock: 3, ram: '16GB' },
  { id: 4, name: 'Dell Inspiron', category: 'laptop', price: 60000, stock: 0, ram: '16GB' },
  { id: 5, name: 'Logitech Mouse', category: 'accessories', price: 1500, stock: 20 },
  { id: 6, name: 'Mechanical Keyboard', category: 'accessories', price: 3500, stock: 12 },
]);

function normalizeText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function parseRamGB(ram) {
  if (typeof ram !== 'string') {
    return null;
  }

  const match = ram.trim().match(/^(\d+(?:\.\d+)?)\s*gb$/i);
  return match ? Number(match[1]) : null;
}

export function searchProduct(productName, productItems = products) {
  const normalizedName = normalizeText(productName);
  const product = productItems.find((item) => normalizeText(item.name) === normalizedName);

  if (!product) {
    return {
      found: false,
      productName: typeof productName === 'string' ? productName.trim() : '',
      message: 'Product not found in the store catalogue.',
    };
  }

  return { found: true, product: { ...product } };
}

export function filterProducts({ category, maxPrice, minRamGB } = {}, productItems = products) {
  const normalizedCategory = normalizeText(category);
  const matches = productItems.filter((product) => {
    if (normalizeText(product.category) !== normalizedCategory) {
      return false;
    }

    if (maxPrice !== undefined && product.price > maxPrice) {
      return false;
    }

    if (minRamGB !== undefined) {
      const productRamGB = parseRamGB(product.ram);
      if (productRamGB === null || productRamGB < minRamGB) {
        return false;
      }
    }

    return true;
  });

  return {
    category: normalizedCategory,
    criteria: {
      ...(maxPrice !== undefined ? { maxPrice } : {}),
      ...(minRamGB !== undefined ? { minRamGB } : {}),
    },
    products: matches.map((product) => ({
      ...product,
      available: product.stock > 0,
    })),
    count: matches.length,
  };
}

export function checkStock(productName, productItems = products) {
  const lookup = searchProduct(productName, productItems);
  if (!lookup.found) {
    return lookup;
  }

  return {
    found: true,
    productName: lookup.product.name,
    stock: lookup.product.stock,
    available: lookup.product.stock > 0,
    status: lookup.product.stock > 0 ? 'in stock' : 'out of stock',
  };
}

export function calculateBundle({ items, budget } = {}, productItems = products) {
  const resolvedItems = [];
  const missingProducts = [];
  let total = 0;

  for (const item of items || []) {
    const quantity = item.quantity ?? 1;
    const lookup = searchProduct(item.productName, productItems);

    if (!lookup.found) {
      missingProducts.push(item.productName.trim());
      continue;
    }

    const subtotal = lookup.product.price * quantity;
    total += subtotal;
    resolvedItems.push({
      productName: lookup.product.name,
      unitPrice: lookup.product.price,
      quantity,
      subtotal,
      stock: lookup.product.stock,
      availableForQuantity: lookup.product.stock >= quantity,
    });
  }

  const result = {
    items: resolvedItems,
    missingProducts,
    total,
    allProductsFound: missingProducts.length === 0,
    allItemsAvailable: resolvedItems.every((item) => item.availableForQuantity),
  };

  if (budget !== undefined) {
    result.budget = budget;
    result.withinBudget = total <= budget && missingProducts.length === 0;
    result.remaining = budget - total;
    result.exceedsBudgetBy = Math.max(0, total - budget);
  }

  return result;
}
