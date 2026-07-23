import { supabase } from './supabaseClient';

interface ReportData {
  topic: string;
  report: string;
  trends: string[];
  contradictions: string[];
  sources: { title: string; url: string }[];
}

export async function saveReport(data: ReportData): Promise<number> {
  const { data: row, error } = await supabase
    .from('research_reports')
    .insert({
      topic: data.topic,
      report: data.report,
      trends: data.trends,
      contradictions: data.contradictions,
      sources: data.sources,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return row.id;
}

export async function listReports(): Promise<{ id: number; topic: string; created_at: string }[]> {
  const { data, error } = await supabase
    .from('research_reports')
    .select('id, topic, created_at')
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getReportById(id: number): Promise<{
  id: number;
  topic: string;
  report: string;
  trends: string[];
  contradictions: string[];
  sources: { title: string; url: string }[];
  created_at: string;
} | null> {
  const { data, error } = await supabase
    .from('research_reports')
    .select('*')
    .eq('id', id)
    .single();

  if (error) return null;
  return data;
}
