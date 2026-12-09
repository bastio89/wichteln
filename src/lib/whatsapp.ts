/** WhatsApp-Link mit vorausgefülltem Text (funktioniert auch auf Servern – ohne „use client“). */
export function whatsappUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
