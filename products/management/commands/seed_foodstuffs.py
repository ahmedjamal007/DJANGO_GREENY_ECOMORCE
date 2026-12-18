"""
Seed the database with fake Foodstuffs data: brands, categories, products,
product images and specifications.

Product / category photos are downloaded from TheMealDB's free ingredient image
set (https://www.themealdb.com/images/ingredients/<Name>.png). Brand logos are
generated locally with Pillow. If a download fails (or --offline is given) a
placeholder image is generated instead, so the command always works.

On top of the hand-written base products, extra products are generated as
brand / modifier / pack-size variants (e.g. "Sahara Gold Organic Basmati Rice -
Pack of 6") up to --count. Every product gets at least --min-images gallery
images (pack shot, studio shot, close-up, tinted, angled). Gallery images are
rendered once per base product into media/products/pool/ and shared between
products, so the disk footprint stays small.

Usage:
    python manage.py seed_foodstuffs                      # 5000 products, 4+ images each
    python manage.py seed_foodstuffs --count 1000         # a different total
    python manage.py seed_foodstuffs --min-images 6       # more images per product
    python manage.py seed_foodstuffs --clear              # remove seed data first, then reseed
    python manage.py seed_foodstuffs --offline            # don't download photos
"""
import io
import random
import time
import urllib.parse
import urllib.request
from decimal import Decimal

from django.contrib.contenttypes.models import ContentType
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify
from PIL import Image, ImageDraw, ImageFont
from taggit.models import Tag, TaggedItem

from products.models import (
    Brand,
    Category,
    Product,
    ProductImage,
    ProductSpecifications,
)

IMAGE_URL = "https://www.themealdb.com/images/ingredients/{}.png"

# brand name -> logo colour
BRANDS = {
    "Nile Valley Farms": "#2e7d32",
    "Sahara Gold": "#c08a00",
    "Meadowbrook Dairy": "#1565c0",
    "Spice Caravan": "#bf360c",
    "Olivetta Groves": "#558b2f",
    "Harvest Basket": "#6d4c41",
    "Millstone Mills": "#8d6e63",
    "Blue Harbor": "#00838f",
}

# category name -> ingredient image used for the category photo
CATEGORIES = {
    "Rice & Grains": "Basmati Rice",
    "Pasta & Noodles": "Spaghetti",
    "Oils & Vinegars": "Olive Oil",
    "Dairy & Eggs": "Cheddar Cheese",
    "Canned Goods": "Chopped Tomatoes",
    "Legumes & Pulses": "Red Lentils",
    "Spices & Seasonings": "Paprika",
    "Baking Essentials": "Plain Flour",
    "Sauces & Condiments": "Tomato Ketchup",
    "Nuts & Dried Fruits": "Almonds",
    "Breakfast & Spreads": "Honey",
}

# (name, image ingredient, category, brand, price, weight kg, unit text, tags)
PRODUCTS = [
    # Rice & Grains
    ("Premium Egyptian Rice", "Rice", "Rice & Grains", "Nile Valley Farms", "45.00", "1.00", "1 kg bag", ["rice", "grains", "staple"]),
    ("Long Grain Basmati Rice", "Basmati Rice", "Rice & Grains", "Sahara Gold", "89.50", "2.00", "2 kg bag", ["rice", "basmati", "grains"]),
    ("Moroccan Couscous", "Couscous", "Rice & Grains", "Harvest Basket", "38.00", "0.50", "500 g pack", ["couscous", "grains"]),
    ("Organic White Quinoa", "Quinoa", "Rice & Grains", "Harvest Basket", "120.00", "0.50", "500 g pack", ["quinoa", "organic", "gluten-free"]),
    ("Whole Rolled Oats", "Oats", "Rice & Grains", "Millstone Mills", "55.00", "0.80", "800 g box", ["oats", "breakfast", "fiber"]),
    # Pasta & Noodles
    ("Classic Spaghetti", "Spaghetti", "Pasta & Noodles", "Olivetta Groves", "24.00", "0.50", "500 g pack", ["pasta", "spaghetti"]),
    ("Penne Rigate", "Penne Rigate", "Pasta & Noodles", "Olivetta Groves", "24.00", "0.50", "500 g pack", ["pasta", "penne"]),
    ("Oven-Ready Lasagne Sheets", "Lasagne Sheets", "Pasta & Noodles", "Olivetta Groves", "42.00", "0.50", "500 g box", ["pasta", "lasagne"]),
    ("Golden Egg Noodles", "Egg Noodles", "Pasta & Noodles", "Harvest Basket", "30.00", "0.40", "400 g pack", ["noodles", "asian"]),
    ("Thin Rice Noodles", "Rice Noodles", "Pasta & Noodles", "Harvest Basket", "34.00", "0.40", "400 g pack", ["noodles", "gluten-free", "asian"]),
    # Oils & Vinegars
    ("Extra Virgin Olive Oil", "Olive Oil", "Oils & Vinegars", "Olivetta Groves", "185.00", "0.75", "750 ml bottle", ["oil", "olive", "cold-pressed"]),
    ("Pure Sunflower Oil", "Sunflower Oil", "Oils & Vinegars", "Sahara Gold", "78.00", "1.50", "1.5 L bottle", ["oil", "cooking"]),
    ("Vegetable Cooking Oil", "Vegetable Oil", "Oils & Vinegars", "Sahara Gold", "65.00", "1.00", "1 L bottle", ["oil", "cooking", "frying"]),
    ("Aged Balsamic Vinegar", "Balsamic Vinegar", "Oils & Vinegars", "Olivetta Groves", "95.00", "0.50", "500 ml bottle", ["vinegar", "dressing"]),
    # Dairy & Eggs
    ("Full Cream Milk", "Milk", "Dairy & Eggs", "Meadowbrook Dairy", "32.00", "1.00", "1 L carton", ["milk", "dairy"]),
    ("Salted Farm Butter", "Butter", "Dairy & Eggs", "Meadowbrook Dairy", "70.00", "0.20", "200 g block", ["butter", "dairy", "baking"]),
    ("Mature Cheddar Cheese", "Cheddar Cheese", "Dairy & Eggs", "Meadowbrook Dairy", "110.00", "0.40", "400 g block", ["cheese", "dairy"]),
    ("Fresh Mozzarella", "Mozzarella", "Dairy & Eggs", "Meadowbrook Dairy", "85.00", "0.25", "250 g ball", ["cheese", "dairy", "pizza"]),
    ("Grated Parmesan", "Parmesan", "Dairy & Eggs", "Olivetta Groves", "135.00", "0.20", "200 g tub", ["cheese", "dairy", "italian"]),
    ("Free Range Eggs", "Eggs", "Dairy & Eggs", "Nile Valley Farms", "75.00", "0.70", "Tray of 12", ["eggs", "protein"]),
    ("Thick Greek Yogurt", "Greek Yogurt", "Dairy & Eggs", "Meadowbrook Dairy", "40.00", "0.50", "500 g tub", ["yogurt", "dairy", "protein"]),
    # Canned Goods
    ("Chopped Tomatoes", "Chopped Tomatoes", "Canned Goods", "Nile Valley Farms", "22.00", "0.40", "400 g can", ["canned", "tomatoes"]),
    ("Light Tuna Chunks", "Tuna", "Canned Goods", "Blue Harbor", "48.00", "0.16", "160 g can", ["canned", "tuna", "seafood"]),
    ("Creamy Coconut Milk", "Coconut Milk", "Canned Goods", "Harvest Basket", "36.00", "0.40", "400 ml can", ["canned", "coconut", "vegan"]),
    ("Golden Sweetcorn", "Sweetcorn", "Canned Goods", "Nile Valley Farms", "26.00", "0.34", "340 g can", ["canned", "corn", "vegetables"]),
    ("Tomato Puree", "Tomato Puree", "Canned Goods", "Nile Valley Farms", "18.00", "0.20", "200 g tube", ["tomatoes", "cooking"]),
    # Legumes & Pulses
    ("Red Split Lentils", "Red Lentils", "Legumes & Pulses", "Nile Valley Farms", "42.00", "1.00", "1 kg bag", ["lentils", "legumes", "protein"]),
    ("Dried Chickpeas", "Chickpeas", "Legumes & Pulses", "Sahara Gold", "38.00", "1.00", "1 kg bag", ["chickpeas", "legumes"]),
    ("Red Kidney Beans", "Kidney Beans", "Legumes & Pulses", "Harvest Basket", "46.00", "1.00", "1 kg bag", ["beans", "legumes"]),
    ("Black Turtle Beans", "Black Beans", "Legumes & Pulses", "Harvest Basket", "52.00", "1.00", "1 kg bag", ["beans", "legumes"]),
    # Spices & Seasonings
    ("Ground Cumin", "Cumin", "Spices & Seasonings", "Spice Caravan", "28.00", "0.10", "100 g jar", ["spices", "cumin"]),
    ("Smoked Paprika", "Paprika", "Spices & Seasonings", "Spice Caravan", "32.00", "0.10", "100 g jar", ["spices", "paprika"]),
    ("Turmeric Powder", "Turmeric", "Spices & Seasonings", "Spice Caravan", "30.00", "0.10", "100 g jar", ["spices", "turmeric"]),
    ("Whole Black Pepper", "Black Pepper", "Spices & Seasonings", "Spice Caravan", "45.00", "0.10", "100 g grinder", ["spices", "pepper"]),
    ("Fine Sea Salt", "Salt", "Spices & Seasonings", "Blue Harbor", "12.00", "0.75", "750 g pack", ["salt", "seasoning"]),
    ("Ceylon Cinnamon Sticks", "Cinnamon", "Spices & Seasonings", "Spice Caravan", "40.00", "0.05", "50 g jar", ["spices", "cinnamon", "baking"]),
    # Baking Essentials
    ("All-Purpose Plain Flour", "Plain Flour", "Baking Essentials", "Millstone Mills", "28.00", "1.00", "1 kg bag", ["flour", "baking"]),
    ("Fine Caster Sugar", "Caster Sugar", "Baking Essentials", "Sahara Gold", "30.00", "1.00", "1 kg bag", ["sugar", "baking"]),
    ("Soft Brown Sugar", "Brown Sugar", "Baking Essentials", "Sahara Gold", "34.00", "0.50", "500 g bag", ["sugar", "baking"]),
    ("Baking Powder", "Baking Powder", "Baking Essentials", "Millstone Mills", "14.00", "0.10", "100 g tin", ["baking", "leavening"]),
    ("Instant Dry Yeast", "Yeast", "Baking Essentials", "Millstone Mills", "16.00", "0.05", "5 x 10 g sachets", ["baking", "yeast", "bread"]),
    ("Pure Cocoa Powder", "Cocoa", "Baking Essentials", "Millstone Mills", "65.00", "0.25", "250 g tin", ["cocoa", "baking", "chocolate"]),
    ("Dark Chocolate 70%", "Dark Chocolate", "Baking Essentials", "Millstone Mills", "55.00", "0.10", "100 g bar", ["chocolate", "snack"]),
    # Sauces & Condiments
    ("Tomato Ketchup", "Tomato Ketchup", "Sauces & Condiments", "Nile Valley Farms", "29.00", "0.50", "500 g bottle", ["sauce", "ketchup"]),
    ("Real Mayonnaise", "Mayonnaise", "Sauces & Condiments", "Meadowbrook Dairy", "39.00", "0.40", "400 g jar", ["sauce", "mayonnaise"]),
    ("Naturally Brewed Soy Sauce", "Soy Sauce", "Sauces & Condiments", "Harvest Basket", "35.00", "0.25", "250 ml bottle", ["sauce", "asian"]),
    # Nuts & Dried Fruits
    ("Roasted Almonds", "Almonds", "Nuts & Dried Fruits", "Harvest Basket", "150.00", "0.25", "250 g pack", ["nuts", "snack", "protein"]),
    ("Shelled Walnuts", "Walnuts", "Nuts & Dried Fruits", "Harvest Basket", "170.00", "0.25", "250 g pack", ["nuts", "snack"]),
    ("Salted Cashew Nuts", "Cashew Nuts", "Nuts & Dried Fruits", "Harvest Basket", "180.00", "0.25", "250 g pack", ["nuts", "snack"]),
    ("Golden Raisins", "Raisins", "Nuts & Dried Fruits", "Sahara Gold", "60.00", "0.30", "300 g pack", ["dried-fruit", "snack", "baking"]),
    # Breakfast & Spreads
    ("Pure Wildflower Honey", "Honey", "Breakfast & Spreads", "Nile Valley Farms", "95.00", "0.50", "500 g jar", ["honey", "breakfast", "natural"]),
    ("Smooth Peanut Butter", "Peanut Butter", "Breakfast & Spreads", "Harvest Basket", "70.00", "0.34", "340 g jar", ["spread", "peanut", "protein"]),
    ("Ground Arabica Coffee", "Coffee", "Breakfast & Spreads", "Sahara Gold", "140.00", "0.25", "250 g pack", ["coffee", "breakfast"]),
    ("Farmhouse White Bread", "Bread", "Breakfast & Spreads", "Millstone Mills", "20.00", "0.60", "600 g loaf", ["bread", "bakery", "breakfast"]),
]

DESCRIPTIONS = [
    "{name} from {brand} is carefully selected and packed to keep its natural taste and freshness. A pantry essential for everyday cooking.",
    "Bring quality to your kitchen with {name}. Sourced by {brand} from trusted growers and checked for consistent quality in every pack.",
    "{brand} {name} is perfect for family meals, quick recipes and special occasions alike. Store in a cool, dry place.",
    "Enjoy the rich, authentic flavour of {name}. {brand} brings you great value without compromising on quality.",
]
PROPERTIES = [
    "Origin: Egypt\nShelf life: 12 months\nStorage: cool, dry place",
    "Origin: Imported\nShelf life: 18 months\nStorage: keep sealed after opening",
    "Origin: Local farms\nShelf life: 9 months\nStorage: away from direct sunlight",
    "Origin: Mediterranean\nShelf life: 24 months\nStorage: room temperature",
]
REFRIGERATED_CATEGORIES = {"Dairy & Eggs"}
FLAG_WEIGHTS = [("new", 4), ("sale", 3), ("featured", 3), ("sold_out", 1)]


def _font(size, bold=False):
    for name in (("arialbd.ttf", "DejaVuSans-Bold.ttf") if bold else ("arial.ttf", "DejaVuSans.ttf")):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def _hex_to_rgb(value):
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def _to_jpeg(img, size=600, bg=(255, 255, 255)):
    """Flatten transparency onto a background, pad to a square and encode as JPEG."""
    img = img.convert("RGBA")
    img.thumbnail((size - 60, size - 60))
    canvas = Image.new("RGB", (size, size), bg)
    canvas.paste(img, ((size - img.width) // 2, (size - img.height) // 2), img)
    out = io.BytesIO()
    canvas.save(out, "JPEG", quality=88)
    return out.getvalue()


def _centered_text(draw, box_w, y, text, font, fill):
    w = draw.textlength(text, font=font)
    draw.text(((box_w - w) / 2, y), text, font=font, fill=fill)


def make_placeholder(title, subtitle="", color="#8d6e63", size=600):
    rgb = _hex_to_rgb(color)
    img = Image.new("RGB", (size, size), rgb)
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((30, 30, size - 30, size - 30), radius=40, outline="white", width=6)
    words, lines, line = title.split(), [], ""
    font = _font(54, bold=True)
    for word in words:
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=font) > size - 120 and line:
            lines.append(line)
            line = word
        else:
            line = trial
    lines.append(line)
    y = size / 2 - len(lines) * 34
    for ln in lines:
        _centered_text(draw, size, y, ln, font, "white")
        y += 68
    if subtitle:
        _centered_text(draw, size, y + 10, subtitle, _font(30), "white")
    out = io.BytesIO()
    img.save(out, "JPEG", quality=88)
    return out.getvalue()


def make_brand_logo(name, color, size=400):
    rgb = _hex_to_rgb(color)
    img = Image.new("RGB", (size, size), "white")
    draw = ImageDraw.Draw(img)
    draw.ellipse((60, 30, size - 60, size - 90), fill=rgb)
    initials = "".join(w[0] for w in name.split()[:2]).upper()
    font = _font(110, bold=True)
    w = draw.textlength(initials, font=font)
    draw.text(((size - w) / 2, (size - 60) / 2 - 62), initials, font=font, fill="white")
    _centered_text(draw, size, size - 72, name, _font(32, bold=True), rgb)
    out = io.BytesIO()
    img.save(out, "JPEG", quality=90)
    return out.getvalue()


# ---------------------------------------------------------------- variants
# Extra products are generated as  <brand> <modifier> <base product> [pack]
# e.g. "Sahara Gold Organic Long Grain Basmati Rice - Pack of 6".
# modifier -> price multiplier
MODIFIERS = {
    "": 1.00, "Organic": 1.35, "Premium": 1.25, "Classic": 1.00, "Value": 0.85,
    "Gourmet": 1.40, "Natural": 1.10, "Select": 1.15, "Everyday": 0.90,
    "Golden": 1.20, "Royal": 1.30, "Farmhouse": 1.10, "Signature": 1.25,
    "Traditional": 1.05, "Artisan": 1.45, "Family": 0.95,
}
MODIFIER_LINES = {
    "Organic": "Certified organic, grown without synthetic pesticides or fertilisers.",
    "Premium": "A premium grade, hand-picked for superior taste and texture.",
    "Value": "Great everyday quality at a price the whole family will love.",
    "Gourmet": "A chef-grade selection for when only the best will do.",
    "Natural": "100% natural with no artificial colours, flavours or preservatives.",
    "Artisan": "Produced in small batches using traditional methods.",
    "Family": "A generous size made for busy family kitchens.",
}
# pack count -> price discount
PACKS = {1: 0.00, 2: 0.03, 3: 0.05, 6: 0.08, 12: 0.12}

# Gallery images are shared files under media/products/pool/ so that 20,000+
# image rows don't mean 20,000+ files on disk.
POOL_KINDS = ("hero", "tinted", "closeup", "angled")
POOL_DIR = "products/pool"
CATEGORY_TINTS = ["#fff3e0", "#e8f5e9", "#e3f2fd", "#fce4ec", "#f3e5f5", "#fffde7",
                  "#e0f7fa", "#efebe9", "#f1f8e9", "#ede7f6", "#fbe9e7"]


def build_variants(count, rng):
    """Deterministic list of (slug, name, base_row, brand, modifier, pack) for `count` products."""
    by_base = {}
    for row in PRODUCTS:
        base_words = set(row[0].lower().split())
        combos = [
            (row, brand, mod, pack)
            for brand in BRANDS
            for mod in MODIFIERS
            if not (mod and mod.lower() in base_words)
            for pack in PACKS
        ]
        rng.shuffle(combos)
        by_base[row[0]] = combos
    # round-robin over base products so every base gets a fair share
    ordered, queues = [], list(by_base.values())
    while queues and len(ordered) < count:
        for q in list(queues):
            if not q:
                queues.remove(q)
                continue
            ordered.append(q.pop())
            if len(ordered) >= count:
                break
    out = []
    for row, brand, mod, pack in ordered:
        name = " ".join(x for x in (brand, mod, row[0]) if x)
        if pack > 1:
            name += f" - Pack of {pack}"
        out.append((slugify(name), name, row, brand, mod, pack))
    return out


def _alpha_from_white(img):
    """Give a flat image on a white background a transparent background."""
    img = img.convert("RGBA")
    img.putdata([(r, g, b, 0) if r > 242 and g > 242 and b > 242 else (r, g, b, a)
                 for r, g, b, a in img.getdata()])
    return img


def _fit(img, box):
    img = img.copy()
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    img.thumbnail((box, box))
    return img


def _encode(canvas):
    out = io.BytesIO()
    canvas.convert("RGB").save(out, "JPEG", quality=84, optimize=True)
    return out.getvalue()


def render_pool_image(kind, src, tint, size=600):
    """Render one gallery image variant from an RGBA source photo."""
    if kind == "hero":
        canvas = Image.new("RGB", (size, size), "white")
        im = _fit(src, size - 80)
        canvas.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im)
    elif kind == "tinted":
        canvas = Image.new("RGB", (size, size), tint)
        ImageDraw.Draw(canvas).ellipse((70, 70, size - 70, size - 70), fill="white")
        im = _fit(src, size - 220)
        canvas.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im)
    elif kind == "closeup":
        im = _fit(src, 2000)
        w, h = im.size
        crop = im.crop((int(w * 0.18), int(h * 0.18), int(w * 0.82), int(h * 0.82)))
        scale = size / max(crop.width, crop.height, 1)
        crop = crop.resize((max(1, int(crop.width * scale)), max(1, int(crop.height * scale))), Image.LANCZOS)
        canvas = Image.new("RGB", (size, size), "#faf6ef")
        canvas.paste(crop, ((size - crop.width) // 2, (size - crop.height) // 2), crop)
    else:  # angled
        canvas = Image.new("RGB", (size, size), "#f4f4f4")
        draw = ImageDraw.Draw(canvas)
        for y in range(size):  # soft vertical gradient
            c = 250 - int(22 * y / size)
            draw.line((0, y, size, y), fill=(c, c, c))
        draw.ellipse((120, size - 120, size - 120, size - 80), fill=(205, 205, 205))
        im = _fit(src, size - 170).rotate(12, expand=True, resample=Image.BICUBIC)
        canvas.paste(im, ((size - im.width) // 2, (size - im.height) // 2 - 20), im)
    return _encode(canvas)


def render_pack_shot(src, product_name, brand, color, size=600):
    """Brand packaging mock-up: coloured box with a label showing the product."""
    rgb = _hex_to_rgb(color)
    light = tuple(int(c + (255 - c) * 0.85) for c in rgb)
    canvas = Image.new("RGB", (size, size), light)
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle((110, 50, size - 110, size - 50), radius=36, fill=rgb)
    _centered_text(draw, size, 72, brand.upper(), _font(30, bold=True), "white")
    draw.rounded_rectangle((140, 125, size - 140, size - 140), radius=24, fill="white")
    im = _fit(src, 230)
    canvas.paste(im, ((size - im.width) // 2, 145 + (230 - im.height) // 2), im)
    font = _font(26, bold=True)
    lines, line = [], ""
    for word in product_name.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=font) > size - 300 and line:
            lines.append(line)
            line = word
        else:
            line = trial
    lines.append(line)
    y = size - 150 - 32 * len(lines[:2])
    for ln in lines[:2]:
        _centered_text(draw, size, y, ln, font, rgb)
        y += 32
    _centered_text(draw, size, size - 112, "QUALITY FOODSTUFFS", _font(20, bold=True), "white")
    return _encode(canvas)


class Command(BaseCommand):
    help = "Seed fake Foodstuffs brands, categories and products (each with an image gallery)."

    def add_arguments(self, parser):
        parser.add_argument("--count", type=int, default=5000, help="Total number of products (default 5000).")
        parser.add_argument("--min-images", type=int, default=4, help="Minimum images per product (default 4).")
        parser.add_argument("--clear", action="store_true", help="Delete existing seed data first.")
        parser.add_argument("--offline", action="store_true", help="Don't download photos; use local files / placeholders.")
        parser.add_argument("--seed", type=int, default=42, help="Random seed (default 42).")

    def handle(self, *args, **opts):
        self.offline = opts["offline"]
        self.min_images = max(1, opts["min_images"])
        self._cache = {}
        self.downloaded = self.generated = 0
        seed = opts["seed"]
        count = max(opts["count"], len(PRODUCTS))

        if opts["clear"]:
            self.clear(count, seed)

        with transaction.atomic():
            rng = random.Random(seed)
            brands = {name: self.seed_brand(name, color) for name, color in BRANDS.items()}
            categories = {name: self.seed_category(name, ing) for name, ing in CATEGORIES.items()}
            created = sum(self.seed_product(row, brands, categories, rng) for row in PRODUCTS)
            self.stdout.write(f"Base products ready ({len(PRODUCTS)}).")
            created += self.seed_variants(count - len(PRODUCTS), brands, categories, seed)
            n_images = self.seed_galleries(count, seed)

        self.stdout.write(self.style.SUCCESS(
            f"Done: {Product.objects.count()} products in DB ({created} new), "
            f"{n_images} gallery images added, {ProductImage.objects.count()} images in total. "
            f"Photos downloaded: {self.downloaded}, image files generated: {self.generated}."
        ))

    # ------------------------------------------------------------------ photos
    def source_image(self, ingredient, fallback_title, color, local=None):
        """RGBA source photo for an ingredient: download -> local file -> placeholder."""
        if ingredient in self._cache:
            return self._cache[ingredient]
        img = None
        if not self.offline:
            url = IMAGE_URL.format(urllib.parse.quote(ingredient))
            for attempt in range(3):
                try:
                    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (seed-script)"})
                    with urllib.request.urlopen(req, timeout=20) as resp:
                        raw = resp.read(5 * 1024 * 1024)
                    img = Image.open(io.BytesIO(raw))
                    img.load()
                    img = img.convert("RGBA")
                    self.downloaded += 1
                    break
                except Exception as exc:  # noqa: BLE001 - network / decode errors
                    if attempt == 2:
                        self.stderr.write(f"  ! could not download '{ingredient}' ({exc})")
                    time.sleep(1.5 * (attempt + 1))
            time.sleep(0.2)  # be gentle with the image host
        if img is None and local and default_storage.exists(local):
            with default_storage.open(local) as fh:
                img = _alpha_from_white(Image.open(fh))
        if img is None:
            img = _alpha_from_white(Image.open(io.BytesIO(make_placeholder(fallback_title, ingredient, color))))
            self.generated += 1
        self._cache[ingredient] = img
        return img

    def photo_jpeg(self, ingredient, fallback_title, color, local=None):
        src = self.source_image(ingredient, fallback_title, color, local)
        return _to_jpeg(src)

    def ensure_pool(self, row):
        """Make sure the shared gallery images for one base product exist; return their paths."""
        name, ingredient, cat_name = row[0], row[1], row[2]
        tint = CATEGORY_TINTS[list(CATEGORIES).index(cat_name) % len(CATEGORY_TINTS)]
        local = f"products/{slugify(name)}.jpg"
        paths = {}
        jobs = [(k, f"{POOL_DIR}/{slugify(ingredient)}-{k}.jpg") for k in POOL_KINDS]
        jobs += [(f"pack-{b}", f"{POOL_DIR}/{slugify(ingredient)}-pack-{slugify(b)}.jpg") for b in BRANDS]
        for key, path in jobs:
            if not default_storage.exists(path):
                src = self.source_image(ingredient, name, "#8d6e63", local)
                if key.startswith("pack-"):
                    brand = key[5:]
                    data = render_pack_shot(src, name, brand, BRANDS[brand])
                else:
                    data = render_pool_image(key, src, tint)
                path = default_storage.save(path, ContentFile(data))
                self.generated += 1
            paths[key] = path
        return paths

    # ------------------------------------------------------------------ seeding
    def seed_brand(self, name, color):
        brand, _ = Brand.objects.get_or_create(name=name)
        if not brand.img:
            brand.img.save(f"{slugify(name)}.jpg", ContentFile(make_brand_logo(name, color)), save=True)
            self.generated += 1
        return brand

    def seed_category(self, name, ingredient):
        category, _ = Category.objects.get_or_create(name=name)
        if not category.img:
            category.img.save(f"{slugify(name)}.jpg",
                              ContentFile(self.photo_jpeg(ingredient, name, "#6d4c41")), save=True)
        return category

    def seed_product(self, row, brands, categories, rng):
        """One of the hand-written base products."""
        name, ingredient, cat_name, brand_name, price, weight, unit, tags = row
        brand, category = brands[brand_name], categories[cat_name]
        flag = rng.choices([f for f, _ in FLAG_WEIGHTS], weights=[w for _, w in FLAG_WEIGHTS])[0]
        quantity = 0 if flag == "sold_out" else rng.randint(10, 250)
        price = Decimal(price)
        if flag == "sale":
            price = (price * Decimal("0.85")).quantize(Decimal("0.01"))
        product, created = Product.objects.update_or_create(
            slug=slugify(name),
            defaults=dict(
                name=name,
                subtitle=f"{brand.name} · {unit}",
                description=rng.choice(DESCRIPTIONS).format(name=name, brand=brand.name),
                price=price, quantity=quantity, brand=brand, category=category, flag=flag,
            ),
        )
        product.tags.set(tags + ["foodstuffs"])
        props = rng.choice(PROPERTIES)
        if cat_name in REFRIGERATED_CATEGORIES:
            props = props.rsplit("\n", 1)[0] + "\nStorage: keep refrigerated at 2-6°C"
        ProductSpecifications.objects.update_or_create(
            product=product,
            defaults=dict(weight=Decimal(weight), properties=f"Pack size: {unit}\n{props}"),
        )
        return int(created)

    def seed_variants(self, n, brands, categories, seed):
        """Bulk-create the generated brand / modifier / pack-size products."""
        if n <= 0:
            return 0
        rng = random.Random(seed + 1)
        variants = build_variants(n, random.Random(seed))
        existing = set(Product.objects.filter(slug__in=[v[0] for v in variants]).values_list("slug", flat=True))
        todo = [v for v in variants if v[0] not in existing]
        if not todo:
            return 0
        self.stdout.write(f"Creating {len(todo)} generated products...")
        products, specs, tag_lists = [], [], []
        for slug, name, row, brand_name, mod, pack in todo:
            base_name, _, cat_name, _, price, weight, unit, tags = row
            flag = rng.choices([f for f, _ in FLAG_WEIGHTS], weights=[w for _, w in FLAG_WEIGHTS])[0]
            p = Decimal(price) * Decimal(str(MODIFIERS[mod])) * pack * Decimal(str(1 - PACKS[pack]))
            p *= Decimal(str(round(rng.uniform(0.92, 1.08), 3)))
            if flag == "sale":
                p *= Decimal("0.85")
            pack_unit = unit if pack == 1 else f"{pack} x {unit}"
            desc = rng.choice(DESCRIPTIONS).format(name=f"{mod} {base_name}".strip(), brand=brand_name)
            if mod in MODIFIER_LINES:
                desc += " " + MODIFIER_LINES[mod]
            p = p.quantize(Decimal("0.01"))
            products.append(Product(
                slug=slug, name=name[:100], subtitle=f"{brand_name} · {pack_unit}"[:100],
                description=desc, price=p,
                # bulk_create skips save(), so set the 20% default cost here
                cost_price=(p * Decimal("0.20")).quantize(Decimal("0.01")),
                quantity=0 if flag == "sold_out" else rng.randint(5, 500),
                brand=brands[brand_name], category=categories[cat_name], flag=flag,
            ))
            props = rng.choice(PROPERTIES)
            if cat_name in REFRIGERATED_CATEGORIES:
                props = props.rsplit("\n", 1)[0] + "\nStorage: keep refrigerated at 2-6°C"
            specs.append((Decimal(weight) * pack, f"Pack size: {pack_unit}\n{props}"))
            tag_lists.append(list(dict.fromkeys(tags + ["foodstuffs"] + ([slugify(mod)] if mod else []))))

        # bulk_create skips Product.save(); slugs are already unique by construction.
        Product.objects.bulk_create(products, batch_size=500)
        ids = dict(Product.objects.filter(slug__in=[p.slug for p in products]).values_list("slug", "id"))
        ProductSpecifications.objects.bulk_create(
            [ProductSpecifications(product_id=ids[p.slug], weight=w, properties=pr)
             for p, (w, pr) in zip(products, specs)], batch_size=500)

        names = {t for ts in tag_lists for t in ts}
        tags = {t.name: t for t in Tag.objects.filter(name__in=names)}
        for t in sorted(names - tags.keys()):
            tags[t] = Tag.objects.create(name=t)
        ct = ContentType.objects.get_for_model(Product)
        TaggedItem.objects.bulk_create(
            [TaggedItem(content_type=ct, object_id=ids[p.slug], tag=tags[t])
             for p, ts in zip(products, tag_lists) for t in ts], batch_size=1000)
        return len(products)

    def seed_galleries(self, count, seed):
        """Top every seeded product (old and new) up to at least --min-images images."""
        rng = random.Random(seed + 2)
        base_of = {slugify(row[0]): (row, row[3]) for row in PRODUCTS}
        for slug, _, row, brand, _, _ in build_variants(count - len(PRODUCTS), random.Random(seed)):
            base_of[slug] = (row, brand)

        current = {}
        for pid, path in ProductImage.objects.filter(product__slug__in=base_of).values_list("product_id", "image"):
            current.setdefault(pid, set()).add(path)
        products = Product.objects.filter(slug__in=base_of).values_list("id", "slug").order_by("id")

        pools, new_rows = {}, []
        for pid, slug in products:
            have = current.get(pid, set())
            if len(have) >= self.min_images:
                continue
            target = self.min_images + rng.randint(0, 1)  # 4 or 5 images by default
            row, brand = base_of[slug]
            if row[0] not in pools:
                pools[row[0]] = self.ensure_pool(row)
                self.stdout.write(f"  image pool ready: {row[0]}")
            pool = pools[row[0]]
            extras = [pool["tinted"], pool["closeup"], pool["angled"]]
            rng.shuffle(extras)
            # a product that already has its own photo doesn't need the hero shot again
            wanted = [pool[f"pack-{brand}"]] + ([] if have else [pool["hero"]]) + extras + [pool["hero"]]
            for path in wanted:
                if len(have) >= target:
                    break
                if path not in have:
                    new_rows.append(ProductImage(product_id=pid, image=path))
                    have.add(path)
        ProductImage.objects.bulk_create(new_rows, batch_size=1000)
        return len(new_rows)

    def clear(self, count, seed):
        slugs = [slugify(row[0]) for row in PRODUCTS]
        slugs += [v[0] for v in build_variants(count - len(PRODUCTS), random.Random(seed))]
        products = Product.objects.filter(slug__in=slugs)
        # own (non-shared) photos are deleted per product; shared pool files below
        for pimg in ProductImage.objects.filter(product__in=products).exclude(image__startswith=POOL_DIR):
            pimg.image.delete(save=False)
        n_products = products.count()
        products.delete()
        if default_storage.exists(POOL_DIR):
            for fname in default_storage.listdir(POOL_DIR)[1]:
                default_storage.delete(f"{POOL_DIR}/{fname}")
        n_brands = n_cats = 0
        for brand in Brand.objects.filter(name__in=BRANDS):
            if not brand.products_brand.exists():
                brand.img.delete(save=False)
                brand.delete()
                n_brands += 1
        for cat in Category.objects.filter(name__in=CATEGORIES):
            if not cat.products_category.exists():
                cat.img.delete(save=False)
                cat.delete()
                n_cats += 1
        self.stdout.write(self.style.WARNING(
            f"Cleared {n_products} products, {n_brands} brands, {n_cats} categories."
        ))
