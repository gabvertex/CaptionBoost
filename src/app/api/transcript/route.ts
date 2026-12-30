import { NextResponse } from 'next/server'
import { fetchTranscript, VIDEO_ID } from '@/lib/transcript'

// Fallback server-side per la trascrizione (spec §3 step 2): quando il client
// non trova captions su YouTube, il background chiede qui la trascrizione
// tramite la libreria youtube-transcript.
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const videoId = searchParams.get('videoId') || ''

    if (!VIDEO_ID.test(videoId)) {
      return NextResponse.json(
        { error: 'Parametro "videoId" mancante o non valido.' },
        { status: 400 }
      )
    }

    const captions = await fetchTranscript(videoId)
    if (captions.length === 0) {
      return NextResponse.json(
        { error: 'Trascrizione non disponibile per questo video.' },
        { status: 404 }
      )
    }

    return NextResponse.json({ success: true, captions })
  } catch (error) {
    console.error('Transcript API Route Error:', error)
    return NextResponse.json(
      { error: 'Impossibile recuperare la trascrizione. Riprova.' },
      { status: 500 }
    )
  }
}
