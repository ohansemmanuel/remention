import { SourceDTO, WebsiteSourceData, TextSourceData, SourceData } from './SourceDTO';

// Base fields shared by all source types (with timestamps converted to numbers)
type SourceBase = Omit<
  Extract<SourceDTO, { type: 'website' }>,
  'createdAt' | 'updatedAt' | 'type' | 'data'
> & {
  createdAt: number;
  updatedAt: number;
};

// Discriminated union for Source based on type
export type Source =
  | (SourceBase & { type: 'website'; data: WebsiteSourceData })
  | (SourceBase & { type: 'text'; data: TextSourceData })
  | (SourceBase & { type: 'file'; data: SourceData })
  | (SourceBase & { type: 'qa'; data: SourceData })
  | (SourceBase & { type: 'notion'; data: SourceData });
