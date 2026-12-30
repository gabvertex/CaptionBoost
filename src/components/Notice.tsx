"use client";

import { useLanguage } from "@/contexts/LanguageContext";

export interface NoticeMessage {
  text: string;
  isError: boolean;
}

/** Esito di un'operazione, tradotto e annunciato dagli screen reader. */
export default function Notice({ message }: { message: NoticeMessage | null }) {
  const { t } = useLanguage();
  if (!message) return null;
  return (
    <div
      role={message.isError ? "alert" : "status"}
      className={`p-3 rounded-xl text-sm border ${
        message.isError
          ? "bg-rose-50 border-rose-200 text-rose-700"
          : "bg-emerald-50 border-emerald-200 text-emerald-800"
      }`}
    >
      {t(message.text)}
    </div>
  );
}
