// i18n ringan tanpa dependensi. Tambah locale baru cukup di MESSAGES.
export type Locale = "id" | "en";

export const MESSAGES = {
  id: {
    step: "Langkah",
    of: "dari",
    search: "Cari",
    searchPlaceholder: "Judul & artis, atau tempel link YouTube",
    style: "Gaya",
    generate: "Generate",
    download: "Unduh",
    retry: "Coba lagi",
    uploadAudio: "Audio diblokir YouTube. Unggah audio sendiri:",
    chooseRange: "Pilih rentang lirik",
    preview: "Pratinjau tema",
    queued: "Menunggu",
    rendering: "Merender",
    done: "Selesai",
    failed: "Gagal",
    song: "Lagu",
    noResult: "Tidak ada hasil. Coba judul lain atau unggah audio.",
  },
  en: {
    step: "Step",
    of: "of",
    search: "Search",
    searchPlaceholder: "Title & artist, or paste a YouTube link",
    style: "Style",
    generate: "Generate",
    download: "Download",
    retry: "Try again",
    uploadAudio: "YouTube blocked audio. Upload your own audio:",
    chooseRange: "Choose lyric range",
    preview: "Theme preview",
    queued: "Queued",
    rendering: "Rendering",
    done: "Done",
    failed: "Failed",
    song: "Song",
    noResult: "No results. Try another title or upload audio.",
  },
} as const;

export type Messages = (typeof MESSAGES)[Locale];