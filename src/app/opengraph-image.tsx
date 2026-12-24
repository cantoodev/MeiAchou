import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Mei Achou — Licitações e Compras Públicas para MEI, ME e EPP no Brasil";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#EFEFEF",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Topo: Marca + selo */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", fontSize: 42 }}>
            <span style={{ fontStyle: "italic", color: "#141618", fontWeight: 400 }}>
              Mei
            </span>
            <span style={{ color: "#0000EE", fontWeight: 700 }}>Achou</span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "rgba(0, 0, 238, 0.1)",
              color: "#0000EE",
              padding: "10px 22px",
              borderRadius: 999,
              fontSize: 20,
              fontWeight: 600,
            }}
          >
            27 estados · PNCP em tempo real
          </div>
        </div>

        {/* Centro: Headline principal */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 960 }}>
          <div
            style={{
              fontSize: 64,
              lineHeight: 1.08,
              fontWeight: 700,
              color: "#000000",
              letterSpacing: "-0.03em",
            }}
          >
            Edital certo pro seu CNPJ,{" "}
            <span style={{ color: "#0000EE" }}>sem caçar no escuro.</span>
          </div>
          <div
            style={{
              fontSize: 26,
              lineHeight: 1.4,
              color: "#3F434A",
              fontWeight: 400,
            }}
          >
            Radar de licitações do PNCP por CNAE, calculadora de preço, mapa de calor e
            prontidão documental para MEI, ME, EPP e assessorias.
          </div>
        </div>

        {/* Rodapé: Provas de valor */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "2px solid rgba(20, 22, 24, 0.1)",
            paddingTop: 28,
            fontSize: 21,
            color: "#525760",
            fontWeight: 600,
          }}
        >
          <span>5.570 municípios com distância real</span>
          <span>Sem senha do gov.br ou SICAF</span>
          <span style={{ color: "#0000EE" }}>meiachou.com.br</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
