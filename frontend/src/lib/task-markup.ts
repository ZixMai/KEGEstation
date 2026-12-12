import DOMPurify from "dompurify";

export function sanitizeTaskMarkup(html: string) {
	const body = DOMPurify.sanitize(html, {
		RETURN_DOM: true,
		FORBID_TAGS: ["style", "form", "input", "button"],
	});
	if (!(body instanceof HTMLElement)) return null;
	// Legacy exports reference decorative file icons outside the application.
	for (const icon of body.querySelectorAll('img[alt="Файл"][src^="images/"]')) {
		if (/^images\/image[24]\.png$/.test(icon.getAttribute("src") ?? "")) {
			icon.replaceWith("📎 ");
		}
	}
	return body;
}

const oldAttachments =
	"https://api.kege-station.ru/api/v1/attachments/getFile/";

// Only change the display URL. Keep stored attachment references portable.
export function taskImageSrc(src: string) {
	const api = process.env.NEXT_PUBLIC_API_URL;
	if (!api || !src?.startsWith(oldAttachments)) return src;
	const key = src.slice(oldAttachments.length);
	if (!/^[\w-]+(?:\.[\w-]+)*$/.test(key)) return src;
	return new URL(`attachments/getFile/${key}`, api).href;
}
