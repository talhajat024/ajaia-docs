export async function api<T = any>(url: string, method = 'GET', data?: unknown): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && data instanceof FormData;
  const response = await fetch(url, {
    method,
    headers: data && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? (isForm ? (data as FormData) : JSON.stringify(data)) : undefined,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.error || 'Request failed'), { status: response.status });
  return result;
}
