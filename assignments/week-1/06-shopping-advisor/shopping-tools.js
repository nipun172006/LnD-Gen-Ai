import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import {
  calculateBundle,
  checkStock,
  filterProducts,
  searchProduct,
} from './product-data.js';

function logExecution(logger, name, input) {
  logger(`[tool:${name}] input=${JSON.stringify(input)}`);
}

export function createSearchProductTool(logger = console.log) {
  return tool(
    async ({ productName }) => {
      const input = { productName: productName.trim() };
      logExecution(logger, 'search_product', input);
      return JSON.stringify({ ...searchProduct(input.productName), currency: 'INR' });
    },
    {
      name: 'search_product',
      description: 'Retrieves one exact product from the fictional internal store catalogue, including its store price, specifications and stock.',
      schema: z.object({
        productName: z.string().trim().min(1).describe('Exact product name from the store catalogue'),
      }),
    },
  );
}

export function createFilterProductsTool(logger = console.log) {
  return tool(
    async (input) => {
      const normalizedInput = {
        category: input.category.trim().toLowerCase(),
        ...(input.maxPrice !== undefined ? { maxPrice: input.maxPrice } : {}),
        ...(input.minRamGB !== undefined ? { minRamGB: input.minRamGB } : {}),
      };
      logExecution(logger, 'filter_products', normalizedInput);
      return JSON.stringify({ ...filterProducts(normalizedInput), currency: 'INR' });
    },
    {
      name: 'filter_products',
      description: 'Filters the internal store catalogue by category and optional inclusive maximum price and minimum RAM. Results include stock and availability.',
      schema: z.object({
        category: z.string().trim().min(1).describe('Product category such as laptop or accessories'),
        maxPrice: z.number().finite().nonnegative().optional()
          .describe('Optional inclusive maximum store price in INR'),
        minRamGB: z.number().finite().positive().optional()
          .describe('Optional minimum RAM capacity in GB'),
      }),
    },
  );
}

export function createCheckStockTool(logger = console.log) {
  return tool(
    async ({ productName }) => {
      const input = { productName: productName.trim() };
      logExecution(logger, 'check_stock', input);
      return JSON.stringify(checkStock(input.productName));
    },
    {
      name: 'check_stock',
      description: 'Checks current availability for one exact product in the fictional internal store catalogue.',
      schema: z.object({
        productName: z.string().trim().min(1).describe('Exact product name to check'),
      }),
    },
  );
}

export function createCalculateBundleTool(logger = console.log) {
  return tool(
    async (input) => {
      logExecution(logger, 'calculate_bundle', input);
      return JSON.stringify({ ...calculateBundle(input), currency: 'INR' });
    },
    {
      name: 'calculate_bundle',
      description: 'Deterministically calculates the combined internal store price and stock availability of selected products, with an optional total budget check.',
      schema: z.object({
        items: z.array(z.object({
          productName: z.string().trim().min(1),
          quantity: z.number().int().positive().optional().default(1),
        })).min(1),
        budget: z.number().finite().nonnegative().optional(),
      }),
    },
  );
}

export function createShoppingTools(logger = console.log) {
  return [
    createSearchProductTool(logger),
    createFilterProductsTool(logger),
    createCheckStockTool(logger),
    createCalculateBundleTool(logger),
  ];
}
