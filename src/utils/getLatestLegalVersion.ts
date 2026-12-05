import { supabaseApiRequest } from '../lib/supabaseApi';
import { LegalDocument } from '../types/LegalDocument';
import { LegalDocumentVersion } from '../types/LegalDocumentVersion';

export interface LegalDocumentWithVersion {
  document: LegalDocument;
  version: LegalDocumentVersion | null;
}

export async function getLatestLegalVersion(slug: string): Promise<LegalDocumentWithVersion | null> {
  try {
    const result = await supabaseApiRequest<{ data: LegalDocumentWithVersion }>(`/api/legal/${encodeURIComponent(slug)}?current=true`);
    return result.data || null;
  } catch { return null; }
}

export async function getAllRequiredLegalDocuments(): Promise<LegalDocument[]> {
  try {
    const result = await supabaseApiRequest<{ data: LegalDocument[] }>('/api/legal?required=true');
    return result.data || [];
  } catch { return []; }
}
