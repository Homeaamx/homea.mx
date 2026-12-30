"""Vista previa local de los correos de Shopify con pedidos ficticios.

    python3 shopify-emails/vista-previa.py

Interpreta solo el Liquid que usan estas plantillas (if/elsif/else, for, assign,
comment y unos filtros). La prueba definitiva es la vista previa de Shopify.
"""
import html, re
from datetime import datetime
from urllib.parse import quote
from pathlib import Path

AQUI = Path(__file__).parent
CDN = "https://cdn.shopify.com/s/files/1/0688/0788/4860/files/"
TOK = re.compile(r"({%-?.*?-?%}|{{.*?}})", re.S)


def valor(e, c):
    e = e.strip()
    if e[:1] in "\"'" and e: return e[1:-1]
    if re.fullmatch(r"-?\d+", e): return int(e)
    if e in ("true", "false"): return e == "true"
    v = c
    for p in re.findall(r'[\w-]+|\["[^"]+"\]', e):
        if isinstance(v, tuple): v = v[0] if p == "first" else v[1]
        else: v = v.get(p.strip('[]"')) if isinstance(v, dict) else None
    return v


def filtrar(e, c):
    partes = re.split(r"\s*\|\s*", e.strip())
    v = valor(partes[0], c)
    for f in partes[1:]:
        n, _, a = f.partition(":")
        args = [valor(x, c) for x in re.split(r",\s*(?=\d)", a)] if a else []
        a = args[0] if args else None
        if n == "default": v = v or a
        elif n == "escape": v = html.escape(str(v or ""))
        elif n == "money": v = f"${v / 100:,.2f}"
        elif n == "date": 
            d = datetime.now() if v == "now" else datetime.fromtimestamp(int(v)) if str(v).isdigit() else datetime.fromisoformat(v)
            v = str(int(d.timestamp())) if a == "%s" else d.strftime(a)
        elif n == "plus": v = int(v or 0) + int(a or 0)
        elif n == "minus": v = int(v or 0) - int(a or 0)
        elif n == "downcase": v = str(v).lower()
        elif n == "url_encode": v = quote(str(v), safe="")
        elif n == "slice": v = str(v)[a:a + (args[1] if len(args) > 1 else 1)]
        elif n == "img_url": v = f"{v['image']}&width={a.split('x')[0]}"
        else: raise ValueError(f"Filtro sin soporte: {n}")
    return "" if v is None else v


def cierto(e, c):
    if " or " in e: return any(cierto(x, c) for x in e.split(" or "))
    if " and " in e: return all(cierto(x, c) for x in e.split(" and "))
    m = re.fullmatch(r"(.+?)\s*(==|!=|>)\s*(.+)", e.strip())
    if not m: return valor(e, c) not in (None, False)
    a, b = valor(m[1], c), valor(m[3], c)
    return a == b if m[2] == "==" else a != b if m[2] == "!=" else (a or 0) > b


def analizar(toks, fin=()):
    nodos = []
    while toks:
        t = toks.pop(0)
        if t.startswith("{{"): nodos.append(("out", t[2:-2])); continue
        if not t.startswith("{%"): nodos.append(("txt", t)); continue
        s = t[2:-2].strip("- \n"); k, _, r = s.partition(" ")
        if k in fin: return nodos, k, r
        if k == "assign": nodos.append(("assign", *r.split("=", 1)))
        elif k == "comment":
            while "endcomment" not in toks.pop(0): pass
        elif k == "for":
            cuerpo, _, _ = analizar(toks, ("endfor",)); nodos.append(("for", *r.split(" in "), cuerpo))
        elif k == "unless":
            cuerpo, _, _ = analizar(toks, ("endunless",)); nodos.append(("unless", r, cuerpo))
        elif k == "if":
            ramas, cond = [], r
            while True:
                cuerpo, f, r = analizar(toks, ("elsif", "else", "endif")); ramas.append((cond, cuerpo))
                if f == "endif": break
                cond = r if f == "elsif" else None
            nodos.append(("if", ramas))
        else: raise ValueError(f"Etiqueta sin soporte: {s}")
    if fin: raise ValueError(f"Falta cerrar: {fin}")
    return nodos, None, None


def _con(c, k, x):
    c[k] = x  # como en Liquid: lo asignado dentro del for sigue vivo afuera
    return c


def pintar(nodos, c):
    o = ""
    for n in nodos:
        if n[0] == "txt": o += n[1]
        elif n[0] == "out": o += str(filtrar(n[1], c))
        elif n[0] == "assign": v = filtrar(n[2], c); c[n[1].strip()] = None if v == "" else v
        elif n[0] == "for":
            for x in valor(n[2], c) or []: o += pintar(n[3], _con(c, n[1].strip(), x))
        elif n[0] == "unless":
            if not cierto(n[1], c): o += pintar(n[2], c)
        else:
            for cond, cuerpo in n[1]:
                if cond is None or cierto(cond, c): o += pintar(cuerpo, c); break
    return o


def pieza(marca, titulo, sku, precio, foto, n=1, **props):
    return {"title": titulo, "quantity": n, "final_line_price": precio * n, "image": CDN + foto,
            "properties": [(k.replace("_", " "), v) for k, v in props.items()], "product": {"vendor": marca}, "variant": {"title": "Default Title", "sku": sku}}


ESTUFA = pieza("Mabe", 'Estufa de Empotre a Gas 6 Quemadores Steam Clean y Parrillas Iron Cook Plata Mercury 30" (80 cm)', "MA0C80280CI4", 819400,
               "mabe-ma0c80280ci4-estufa-de-empotre-a-gas-6-quemadores-steam-clean-y-parrillas-iron-cook-1.webp?v=1794042107")
TARJA = pieza("Kele Master Sinks", "Paquete Workstation: tarja cuadra dorada de una tina con mezcladora y accesorios — Kele Workstation", "KWS0110-GD", 1881000,
              "kele-kws0110-gd-paquete-workstation-tarja-cuadra-dorada-de-una-tina-con-mezc-1.webp?v=1795551042",
              Accesorios_incluidos="Mezcladora, contracanasta (ejemplo)")


def pedido(piezas, ciudad, estado, cp, atributos, pendiente=False):
    sub = sum(p["final_line_price"] for p in piezas); iva = round(sub * .16)
    return {"name": "#1001", "order_number": 1001, "created_at": "2026-12-29", "order_status_url": "#",
            "customer": {"first_name": "Cliente"}, "attributes": {"_homea_origen": "web", **atributos},
            "has_pending_payment": pendiente,
            "transactions": [] if pendiente else [{"status": "success", "kind": "sale", "payment_details": {
                "credit_card_company": "Visa", "credit_card_last_four_digits": "4242"}}], "line_items": piezas, "subtotal_price": sub, "shipping_price": 0,
            "tax_price": iva, "total_price": sub + iva,
            "shipping_address": {"first_name": "Cliente", "name": "Cliente de Ejemplo", "address1": "Calle Ejemplo 123",
                                 "address2": "Col. Centro", "zip": cp, "city": ciudad, "province": estado, "phone": "55 0000 0000"}}


CASOS = {
    "1-bajo-pedido": pedido([ESTUFA, TARJA], "Guadalajara", "Jalisco", "44100", {}),
    "2-puede-aplicar-flete": pedido([ESTUFA], "Monterrey", "Nuevo León", "64000", {"Flete": "por cotizar"}),
    "3-entrega-local": pedido([ESTUFA], "Querétaro", "Querétaro", "76000", {"Entrega": "local"}),
    "4-pago-pendiente": pedido([ESTUFA], "Guadalajara", "Jalisco", "44100", {}, True),
}

def borrador(piezas, flete=None, mensaje="", envio=None, descuento=0):
    """Pedido preliminar; `flete` = artículo personalizado que agrega el ejecutivo; `descuento` = a todo el pedido."""
    lineas = list(piezas)
    if flete:
        lineas.insert(0, {"title": flete[0], "quantity": 1, "final_line_price": flete[1], "properties": []})
    d = pedido(lineas, "Monterrey", "Nuevo León", "64000", {})
    if descuento:
        sub = d["subtotal_price"] - descuento; iva = round(sub * .16)
        d.update(subtotal_price=sub, tax_price=iva, total_price=sub + iva, discount_applications=[
            {"target_selection": "all", "target_type": "line_item", "total_allocated_amount": descuento}])
    return {**d, "name": "#D101", "invoice_url": "#", "custom_message": mensaje,
            "shipping_method": {"title": envio} if envio else None}


COTIZADA = {**ESTUFA, "original_line_price": 819400, "final_line_price": 778430, "properties": [
    ("Precio de lista sin IVA", "13,656.00 MXN"), ("Descuento por pieza", "5,462.00 MXN"), ("Disponibilidad", "En stock")]}
FACTURAS = {
    "1-con-flete": borrador([COTIZADA], ("Flete a Monterrey", 250000),
                            "Te comparto tu pedido con el flete a Monterrey ya incluido. Quedo al pendiente de cualquier duda."),
    "2-envio-sin-costo": borrador([ESTUFA, TARJA], envio="Envío a domicilio"),
    "3-envio-por-confirmar": borrador([ESTUFA]),
    "4-varias-piezas-y-descuento": borrador([{**ESTUFA, "quantity": 2, "final_line_price": 819400 * 2}, TARJA], envio="Envío a domicilio", descuento=100000),
}

def cuadra(d):
    """Los renglones deben dar el total que enseña el correo; si no, la vista previa engaña."""
    desc = sum(x["total_allocated_amount"] for x in d.get("discount_applications", []))
    suma = sum(l["final_line_price"] for l in d["line_items"]) - desc + d["shipping_price"] + d["tax_price"]
    assert suma == d["total_price"], (d["name"], suma, d["total_price"])


if __name__ == "__main__":
    for plantilla, prefijo, casos in [("confirmacion-de-pedido", "confirmacion", CASOS),
                                      ("factura-de-pedido-preliminar", "factura", FACTURAS)]:
        nodos, _, _ = analizar(TOK.split((AQUI / f"{plantilla}.liquid").read_text()))
        for nombre, datos in casos.items():
            cuadra(datos)
            (AQUI / "vista-previa" / f"{prefijo}-{nombre}.html").write_text(pintar(nodos, dict(datos)).strip())
            print(prefijo, nombre, "ok")
