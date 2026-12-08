import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { getUniversityInformation } from './university-data.js';

export function createUniversityInformationTool(logger = console.log) {
  return tool(
    async ({ topic }) => {
      const result = getUniversityInformation(topic);
      logger(`[tool:get_university_information] topic="${result.topic}" found=${result.found}`);
      return JSON.stringify(result);
    },
    {
      name: 'get_university_information',
      description: 'Retrieves the university policy for one topic. Supported topics are attendance, examination, fees, library, assignments, and scholarship. Use it for every university-specific factual question. Call it separately for each topic in a multi-topic question.',
      schema: z.object({
        topic: z.string().trim().min(1).describe('One university topic to retrieve'),
      }),
    },
  );
}
