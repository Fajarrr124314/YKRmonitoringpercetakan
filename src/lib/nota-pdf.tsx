// Komponen @react-pdf/renderer yang merender hasil NotaPage.
import { Document, Font, Image as PdfImage, Line, Page, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { getPaperDimensions, NOTA_H, NOTA_W, type NotaOrientation, type NotaPage } from "@/lib/nota-layout";
import { NOTA_LOGO } from "@/lib/nota-logo";

Font.registerHyphenationCallback((w) => [w]);

const s = StyleSheet.create({
  page: { backgroundColor: "#fff", fontFamily: "Helvetica", color: "#000" },
});

export function NotaPdf({
  pages,
  title,
  orientation = "landscape",
  logoSrc,
}: {
  pages: NotaPage[];
  title: string;
  orientation?: NotaOrientation;
  logoSrc?: string;
}) {
  const logo = logoSrc ?? NOTA_LOGO;
  const fallbackDims = getPaperDimensions(orientation);

  return (
    <Document title={title}>
      {pages.map((p, i) => {
        const pageW = p.width ?? fallbackDims.width;
        const pageH = p.height ?? fallbackDims.height;

        // Jika orientation === "portrait" tetapi page berasal dari dimensi native A4 (595x842), tidak perlu di-shrink
        const isLegacyLandscapeOnPortrait = orientation === "portrait" && pageW === NOTA_W;
        const targetW = isLegacyLandscapeOnPortrait ? 595.28 : pageW;
        const targetH = isLegacyLandscapeOnPortrait ? 841.89 : pageH;
        const scale = isLegacyLandscapeOnPortrait ? 0.817 : 1.0;
        const offsetX = isLegacyLandscapeOnPortrait ? (595.28 - NOTA_W * scale) / 2 : 0;
        const offsetY = isLegacyLandscapeOnPortrait ? 36 : 0;

        return (
          <Page
            key={i}
            size={orientation === "portrait" ? "A4" : [pageW || NOTA_W, pageH || NOTA_H]}
            style={s.page}
          >
            {p.showLogo !== false && logo && (
              <PdfImage
                src={logo}
                style={{
                  position: "absolute",
                  left: offsetX + p.logo.x * scale,
                  top: offsetY + p.logo.y * scale,
                  width: p.logo.w * scale,
                  height: p.logo.h * scale,
                }}
              />
            )}
            <Svg
              width={targetW - 1}
              height={targetH - 1}
              style={{ position: "absolute", left: 0, top: 0 }}
            >
              {p.lines.map((l, j) => (
                <Line
                  key={j}
                  x1={offsetX + l.x1 * scale}
                  x2={offsetX + l.x2 * scale}
                  y1={offsetY + l.y * scale}
                  y2={offsetY + l.y * scale}
                  stroke={l.color}
                  strokeWidth={0.75 * scale}
                />
              ))}
            </Svg>
            {p.texts.map((t, j) => {
              const fontSize = t.size * scale;
              const isRight = t.align === "right";
              return (
                <Text
                  key={j}
                  style={{
                    position: "absolute",
                    top: offsetY + (t.y - t.size * 0.88) * scale,
                    fontSize,
                    fontFamily: t.bold ? "Helvetica-Bold" : "Helvetica",
                    left: isRight ? offsetX + (t.x - (t.maxWidth ?? 120)) * scale : offsetX + t.x * scale,
                    ...(isRight
                      ? { width: (t.maxWidth ?? 120) * scale, textAlign: "right" as const }
                      : t.maxWidth
                        ? { width: t.maxWidth * scale }
                        : {}),
                  }}
                >
                  {t.text}
                </Text>
              );
            })}
            {p.watermark && (
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    transform: "rotate(-22deg)",
                    fontSize: 72 * scale,
                    fontFamily: "Helvetica-Bold",
                    letterSpacing: 8 * scale,
                    color: "#e11d48",
                    opacity: 0.16,
                    border: `${5 * scale} solid #e11d48`,
                    padding: `${6 * scale} ${26 * scale}`,
                    borderRadius: 8 * scale,
                  }}
                >
                  {p.watermark}
                </Text>
              </View>
            )}
          </Page>
        );
      })}
    </Document>
  );
}
