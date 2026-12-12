"""Generează cele 2 brief-uri PDF FICTIVE (Art. 9.5 GDPR) pentru public/demo-samples/.
Rulare: python3 docs/make_briefs.py
"""
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
import os

F = "/usr/share/fonts/truetype/dejavu/"
pdfmetrics.registerFont(TTFont("DV", F + "DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("DV-B", F + "DejaVuSans-Bold.ttf"))

INK = colors.HexColor("#0e1116")
MUTED = colors.HexColor("#5d6470")
H1 = ParagraphStyle("h1", fontName="DV-B", fontSize=22, leading=26, textColor=INK, spaceAfter=4)
SUB = ParagraphStyle("sub", fontName="DV", fontSize=10, leading=14, textColor=MUTED, spaceAfter=10)
H2 = ParagraphStyle("h2", fontName="DV-B", fontSize=12, leading=16, textColor=INK, spaceBefore=12, spaceAfter=4)
BODY = ParagraphStyle("b", fontName="DV", fontSize=10, leading=15, textColor=INK)
BUL = ParagraphStyle("bul", parent=BODY, leftIndent=12, bulletIndent=0)
SMALL = ParagraphStyle("s", fontName="DV", fontSize=8, leading=11, textColor=MUTED)


def build(path, title, subtitle, meta, sections, footer):
    doc = SimpleDocTemplate(path, pagesize=A4, leftMargin=20*mm, rightMargin=20*mm,
                            topMargin=18*mm, bottomMargin=18*mm, title=title,
                            author="Document fictiv — HackStage AI 2026")
    s = [Paragraph(title, H1), Paragraph(subtitle, SUB), HRFlowable(width="100%", color=INK, thickness=1.2)]
    t = Table([[Paragraph(f"<b>{k}</b>", BODY), Paragraph(v, BODY)] for k, v in meta],
              colWidths=[38*mm, 132*mm])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                           ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#e4e4df")),
                           ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5)]))
    s += [Spacer(1, 6), t]
    for h, items in sections:
        s.append(Paragraph(h, H2))
        for it in items:
            s.append(Paragraph(it, BUL, bulletText="•"))
    s += [Spacer(1, 14), HRFlowable(width="100%", color=colors.HexColor("#e4e4df")), Spacer(1, 4),
          Paragraph(footer, SMALL)]
    doc.build(s)


FOOT = ("Document 100% fictiv, creat pentru demo-ul HackStage AI 2026. Brandul, cifrele și persoanele "
        "menționate sunt inventate (Art. 9.5 GDPR). Nicio asociere cu entități reale.")

build(
    "/home/claude/p6/public/demo-samples/VoltPulse_Zero_Brief.pdf",
    "Brief de campanie — VoltPulse Zero",
    "Lansare de vară · Influencer marketing · Documentul clientului către agenție",
    [("Brand", "VoltPulse Zero — băutură energizantă fără zahăr pentru Gen-Z"),
     ("Buget total", "<b>15.000 €</b> (onorarii creatori + producție)"),
     ("Perioadă", "15 iunie – 31 august"),
     ("Platforme", "TikTok, Instagram Reels, YouTube Shorts"),
     ("Contact client", "Echipa de marketing VoltPulse (fictiv)")],
    [("Obiectiv", ["Reach unic maxim pentru lansarea de vară.",
                   "Evitarea suprapunerii de audiență: nu plătim de mai multe ori aceiași urmăritori."]),
     ("Public țintă", ["Vârstă 18–25 ani, mediu urban.",
                       "Interese: muzică, gaming, fitness, street culture."]),
     ("Mesaje obligatorii (Mandatory)", [
         "Menționarea clară a gustului <b>zero zahăr</b>.",
         "Marcaj legal ANPC <b>#ad / #parteneriat</b> afișat pe ecran și rostit verbal încă din primele secunde ale clipului.",
         "Ton energic, autentic, fără promisiuni exagerate de performanță."]),
     ("Strict interzis", [
         "Apariția în cadru a oricărui produs concurent: <b>RedBull, Monster, Hell, BlitzVolt</b>.",
         "Asocierea produsului cu consum excesiv sau cu minori.",
         "Afirmații medicale sau de performanță garantată."]),
     ("Livrabile", ["3 clipuri verticale 9:16, 15–30 secunde, per creator selectat.",
                    "Aprobare agenție (verificare ANPC + concurență) înainte de livrarea către brand."]),
     ("KPI", ["Reach unic, rată de suprapunere a audienței sub 10%, zero încălcări de conformitate."])],
    FOOT)

build(
    "/home/claude/p6/public/demo-samples/Lumina_Skin_Brief.pdf",
    "Brief de campanie — Lumina Skin",
    "Gamă skincare clean beauty · Influencer marketing · Documentul clientului către agenție",
    [("Brand", "Lumina Skin — gamă skincare clean beauty"),
     ("Buget total", "<b>10.000 €</b>"),
     ("Perioadă", "1 septembrie – 15 octombrie"),
     ("Platforme", "Instagram Reels, TikTok"),
     ("Contact client", "Echipa de brand Lumina Skin (fictiv)")],
    [("Obiectiv", ["Awareness și încredere în jurul unei rutine matinale naturale."]),
     ("Public țintă", ["Feminin, 18–28 ani, lifestyle și beauty."]),
     ("Mesaje obligatorii (Mandatory)", [
         "Ingrediente naturale.", "Hidratare zilnică.",
         "Marcaj legal ANPC <b>#ad / #parteneriat</b> vizibil și menționat verbal."]),
     ("Strict interzis", [
         "Afirmații medicale exagerate (de ex. „vindecă acneea 100%”).",
         "Produse concurente în cadru.",
         "Comparații denigratoare cu alte branduri."]),
     ("Livrabile", ["2 clipuri verticale 9:16, 15–25 secunde, per creator selectat."]),
     ("KPI", ["Reach unic, interacțiuni calitative, zero încălcări de conformitate."])],
    FOOT)

print("ok")
