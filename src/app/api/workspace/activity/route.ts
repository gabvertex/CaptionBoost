import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/get-user'
import { listAuditLogs, workspaceRoute } from '@/lib/workspace'
import { buildReport, toCsv } from '@/lib/workspace-rules'

const REPORT_DAYS = 30
const VISIBLE_LOGS = 100

/** Registro e report degli ultimi 30 giorni. Con ?format=csv tutto il registro. */
export async function GET(request: Request) {
  return workspaceRoute(() => getAuthenticatedUser(request), 'admin', async (_user, workspace) => {
    if (new URL(request.url).searchParams.get('format') === 'csv') {
      const logs = await listAuditLogs(workspace.id)
      const csv = toCsv([
        ['date', 'user', 'action', 'details'],
        ...logs.map((l) => [l.createdAt, l.actor, l.action, JSON.stringify(l.details)]),
      ])
      // Il BOM fa leggere gli accenti a Excel
      return new Response('\uFEFF' + csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="audit-log.csv"',
        },
      })
    }
    const logs = await listAuditLogs(workspace.id, new Date(Date.now() - REPORT_DAYS * 86_400_000))
    return NextResponse.json({ report: buildReport(logs), logs: logs.slice(0, VISIBLE_LOGS) })
  })
}
