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
    "/home/claude/p6/public/demo-samples/VOLTZ_Energy_Brief.pdf",
    "Brief de campanie — VOLTZ Energy",
    "Lansare VOLTZ Zero (fără zahăr) · Influencer marketing · Documentul clientului către agenție",
    [("Brand", "VOLTZ Energy — băuturi energizante"),
     ("Produs", "VOLTZ Zero (fără zahăr)"),
     ("Buget total", "<b>15.000 €</b> (onorarii creatori + producție)"),
     ("Termen", "20 ianuarie 2027 — sesiunea de iarnă"),
     ("Platforme", "TikTok, Instagram Reels, YouTube Shorts")],
    [("Obiectiv", ["Lansarea VOLTZ Zero către Gen-Z din mediul urban din România.",
                   "Reach unic maxim și prima încercare a produsului în sesiunea de examene de iarnă.",
                   "Evitarea suprapunerii de audiență: nu plătim de mai multe ori aceiași urmăritori."]),
     ("Public țintă", ["18–24 ani, București, Cluj, Iași, Timișoara: studenți și tineri profesioniști.",
                       "Interese: muzică, gaming, fitness, street food.",
                       "Fără targetare sub 18 ani."]),
     ("Mesaje obligatorii (Mandatory)", [
         "„VOLTZ Zero — zero zahăr, energie full”.",
         "Numirea VOLTZ Zero în primele 5 secunde.",
         "Doza afișată cu logo-ul spre cameră cel puțin 2 secunde.",
         "Mesaj de consum responsabil: nerecomandat sub 18 ani, femeilor însărcinate sau persoanelor sensibile la cofeină.",
         "Hashtag <b>#VOLTZZero</b> și marcaj legal ANPC <b>#ad / #parteneriat</b>, vizibil pe ecran și spus verbal din primele secunde."]),
     ("Strict interzis", [
         "Produse concurente în cadru sau menționate: <b>Thunder Rush, RedPeak</b>.",
         "Amestecarea băuturilor energizante cu alcool.",
         "Condus, cascadorii sau provocări periculoase.",
         "Afirmații că VOLTZ înlocuiește somnul, mâncarea sau sfatul medical.",
         "Mediu școlar sau persoane care par sub 18 ani.",
         "Mai mult de o doză consumată în cadru."]),
     ("Livrabile", ["Clipuri verticale 9:16, 15–30 secunde, per creator selectat.",
                    "Aprobare agenție (verificare ANPC + concurență) înainte de livrarea către brand."]),
     ("KPI", ["Reach unic, suprapunere de audiență sub 10%, zero încălcări de conformitate."])],
    FOOT)

build(
    "/home/claude/p6/public/demo-samples/Lumina_Skin_Brief.pdf",
    "Brief de campanie — Lumina Skin",
    "Lansare Lumina Glow Serum · Influencer marketing · Documentul clientului către agenție",
    [("Brand", "Lumina Skin — skincare"),
     ("Produs", "Lumina Glow Serum (niacinamidă 10%)"),
     ("Buget total", "<b>9.000 €</b>"),
     ("Termen", "14 februarie 2027"),
     ("Platforme", "Instagram Reels, TikTok")],
    [("Obiectiv", ["Lansarea Lumina Glow Serum și credibilitate în fața începătorilor în skincare.",
                   "Rutine oneste, fără before/after filtrate."]),
     ("Public țintă", ["20–32 ani, mediu urban din România: femei și bărbați curioși de skincare, cu ten sensibil sau mixt."]),
     ("Mesaje obligatorii (Mandatory)", [
         "„Testat dermatologic”.", "„Fără parfum (fragrance-free)”.",
         "„Rezultate vizibile în 4 săptămâni de utilizare zilnică”.",
         "Hashtag <b>#LuminaGlow</b> și marcaj legal ANPC <b>#ad / #parteneriat</b>, vizibil și menționat verbal."]),
     ("Strict interzis", [
         "Afirmații medicale sau curative (tratarea acneei, eczemelor, rozaceei).",
         "Imagini before/after filtrate sau editate.",
         "Numirea sau compararea cu produse concurente: <b>Glowé, DermaPure</b>.",
         "Expunere la soare fără SPF."]),
     ("Livrabile", ["Clipuri verticale 9:16, 15–25 secunde, per creator selectat."]),
     ("KPI", ["Reach unic, interacțiuni calitative, zero încălcări de conformitate."])],
    FOOT)
print("ok")
