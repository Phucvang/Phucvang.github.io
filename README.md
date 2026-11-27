# Phúc Nguyễn (Phuc Vang) — Portfolio 2026

Website portfolio cá nhân được đóng gói độc lập và triển khai trên **Cloudflare Pages** (`https://phucvang.pages.dev`) — tự chủ 100% tài nguyên ảnh, video, font và không phụ thuộc máy chủ ngoài.

## Cấu trúc thư mục

- `public/` — Bản build web hoàn chỉnh (1:1 từng trang `/`, `/playground`, `/about`, `/contact` và toàn bộ 20 trang dự án `/work/:slug`), sẵn sàng deploy trực tiếp lên Cloudflare Pages (`Build output directory: public`).
- `public/_assets/` — Toàn bộ ảnh, video `.mp4`, font `.woff2` và bundle tương tác đã được tải về self-host.
- `src/data/projects.json` — Dữ liệu CMS của toàn bộ 20 dự án (tiêu đề, phân loại, mô tả, vai trò, ảnh bìa, nội dung chi tiết & bộ sưu tập ảnh).
- `src/components/` — Trọn bộ 25 React / TypeScript components của dự án (`ProjectCards.tsx`, `FocusFrame.tsx`, `StickerBoard.tsx`, `LabStage.tsx`, `GalleryDriver_6.tsx`, `MorphHero.tsx`, `TitleLoader.tsx`, `ContactForm.tsx`, v.v.).
- `scripts/sync-cms.mjs` — Script đồng bộ dữ liệu từ `src/data/projects.json` sang `public/cms-sync.js`.

## Cách chỉnh sửa danh sách dự án (Works)

1. Mở file [`src/data/projects.json`](./src/data/projects.json) để sửa thông tin, thứ tự (`order`), ảnh hoặc thêm dự án mới (ảnh mới có thể đặt trong `public/media/`).
2. Chạy lệnh đồng bộ:
   ```bash
   npm run build
   ```
3. Commit và push lên nhánh `main` để cập nhật phiên bản mới.

## Cấu hình Cloudflare Pages

- **Build command:** `npm run build`
- **Build output directory:** `public`
