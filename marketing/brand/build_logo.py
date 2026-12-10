"""Rebuilds the TradeTrackr logo SVGs with the wordmark outlined.
Needs: pip install fonttools brotli uharfbuzz, and the Schibsted Grotesk 600
woff2 file (fontsource). Set SG_FONT to its path. Run from the output folder.
"""
import io, os, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
FONT=os.environ.get('SG_FONT','schibsted-grotesk-latin-600-normal.woff2')
f=TTFont(FONT); f.flavor=None; buf=io.BytesIO(); f.save(buf); data=buf.getvalue()
tt=TTFont(io.BytesIO(data)); gs=tt.getGlyphSet(); upm=tt['head'].unitsPerEm
cap=tt['OS/2'].sCapHeight
hbfont=hb.Font(hb.Face(data)); b=hb.Buffer(); b.add_str('TradeTrackr'); b.guess_segment_properties(); hb.shape(hbfont,b,{})
names=tt.getGlyphOrder()
def wordmark(size):
    """Return (svg path d, width, capheight) for text at font-size `size`, baseline at y=0."""
    s=size/upm; track=-0.02*size; x=0; d=''
    for info,pos in zip(b.glyph_infos,b.glyph_positions):
        pen=SVGPathPen(gs); tp=TransformPen(pen,(s,0,0,-s,x+pos.x_offset*s,-pos.y_offset*s))
        gs[names[info.codepoint]].draw(tp); d+=pen.getCommands()
        x+=pos.x_advance*s+track
    return d, x-track, cap*s
GLYPH='<rect x="10" y="8.25" width="28" height="4.5" rx="2.25"/><rect x="22.25" y="11.25" width="3.5" height="28.5" rx="1.75"/><rect x="18" y="16.25" width="12" height="16.5" rx="2.5"/>'
BLUE='#0070db'; INK='#0a0d12'; WHITE='#ffffff'
def mark(x,y,size,tile=True,tilefill=BLUE,glyph=WHITE,full=False):
    k=size/48
    t=f'<rect width="48" height="48" rx="{0 if full else 12}" fill="{tilefill}"/>' if tile else ''
    return f'<g transform="translate({x:.3f} {y:.3f}) scale({k:.5f})">{t}<g fill="{glyph}">{GLYPH}</g></g>'
def svg(w,h,body,bg=None):
    r=f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.2f} {h:.2f}" width="{w:.0f}" height="{h:.0f}">{r}{body}</svg>\n'
out={}
out['logo-mark.svg']=svg(48,48,mark(0,0,48))
out['logo-glyph.svg']=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 8.25 28 31.5" width="28" height="31.5"><g fill="{INK}">{GLYPH}</g></svg>\n'

out['app-icon.svg']=svg(48,48,mark(0,0,48,full=True))
# horizontal lockup: text 40px, mark 52 (1.3x font), gap 0.32*mark
FS=40; M=52; G=M*0.32
d,tw,ch=wordmark(FS)
H=M; base=(M+ch)/2  # cap-height optically centred on the mark
def lockup(textfill,tile=True,glyph=WHITE,tilefill=BLUE):
    k=M/48
    if tile:
        return svg(M+G+tw,H,mark(0,0,M,tile=True,glyph=glyph,tilefill=tilefill)+f'<path transform="translate({M+G:.3f} {base:.3f})" fill="{textfill}" d="{d}"/>')
    gw=28*k; g2=G*0.85
    return svg(gw+g2+tw,H,mark(-10*k,0,M,tile=False,glyph=glyph)+f'<path transform="translate({gw+g2:.3f} {base:.3f})" fill="{textfill}" d="{d}"/>')
out['logo-lockup.svg']=lockup(INK)
out['logo-lockup-on-dark.svg']=lockup('#e9ecf1')
out['logo-lockup-mono-white.svg']=lockup(WHITE,tile=False,glyph=WHITE)
out['logo-lockup-mono-ink.svg']=lockup(INK,tile=False,glyph=INK)
# stacked
SM=96; sd,stw,sch=wordmark(36)
W=max(SM,stw); out['logo-stacked.svg']=svg(W,SM+22+sch,mark((W-SM)/2,0,SM)+f'<path transform="translate({(W-stw)/2:.3f} {SM+22+sch:.3f})" fill="{INK}" d="{sd}"/>')
# OG image 1200x630 dark
od,otw,och=wordmark(76); OM=100; OG=OM*0.32; ow=OM+OG+otw
og_body=mark((1200-ow)/2,190,OM)+f'<path transform="translate({(1200-ow)/2+OM+OG:.3f} {190+(OM+och)/2:.3f})" fill="#e9ecf1" d="{od}"/>'
td,ttw,tch=wordmark(30)
out['og.svg']=None
open('wordmark_d.txt','w').write(d)
import json
json.dump({'og':{'ow':ow,'OM':OM},'tw':tw},open('dims.json','w'))
for k,v in out.items():
    if v: open(k,'w').write(v)
# OG built in HTML later (needs tagline in body font)
open('og_logo.svg','w').write(svg(ow,OM,mark(0,0,OM)+f'<path transform="translate({OM+OG:.3f} {(OM+och)/2:.3f})" fill="#e9ecf1" d="{od}"/>'))
print('ok', round(tw,1), round(ch,1))
