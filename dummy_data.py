"""
Seed the database with fake products, each with a downloaded image
saved in media/products/.

Usage (run from the folder that contains manage.py):
    python seed_products.py          # creates 20 products
    python seed_products.py 50       # creates 50 products

Requires: pip install faker requests pillow
"""
import os
import sys

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "project.settings")

import django

django.setup()

import random
import uuid
from io import BytesIO

import requests
from django.conf import settings
from faker import Faker
from PIL import Image

from products.models import Product

fake = Faker()

# How many products to create (default 20, or pass a number on the command line)
n = int(sys.argv[1]) if len(sys.argv) > 1 else 20

# Images are saved in media/products/
PRODUCTS_DIR = "products"
os.makedirs(os.path.join(settings.MEDIA_ROOT, PRODUCTS_DIR), exist_ok=True)


def download_fake_image(width=400, height=400, save_path=None):
    """Download a random fake image; optionally save it as a JPEG at save_path."""
    url = fake.image_url(width=width, height=height)
    resp = requests.get(
        url,
        timeout=15,
        headers={"User-Agent": "Mozilla/5.0"},  # some placeholder sites block bare clients
        allow_redirects=True,                    # picsum.photos redirects to the real image
    )
    resp.raise_for_status()

    img = Image.open(BytesIO(resp.content))
    img.load()  # read the data now, while the bytes are still in memory

    if save_path:
        # convert so PNG/GIF/palette images can be saved as JPEG
        img.convert("RGB").save(save_path, "JPEG", quality=85)

    return url, img


# use the existing Brand and Category models to get random IDs for the products

Brand = Product._meta.get_field("brand").related_model
Category = Product._meta.get_field("category").related_model
brand_ids = list(Brand.objects.values_list("id", flat=True))
category_ids = list(Category.objects.values_list("id", flat=True))

if not brand_ids or not category_ids:
    raise SystemExit("No brands or categories found. Create some first.")


created = 0
for i in range(n):
    product = Product(
        name=fake.text(max_nb_chars=20),
        description=fake.text(max_nb_chars=200),
        price=round(random.uniform(10.0, 100.0), 2),
        quantity=random.randint(1, 100),
        subtitle=fake.text(max_nb_chars=50),
        video_url=fake.url(),
        brand_id=random.choice(brand_ids),
        category_id=random.choice(category_ids),
    )

    # e.g. products/product_3f2a9c....jpg  (relative to MEDIA_ROOT)
    image_name = f"{PRODUCTS_DIR}/product_{uuid.uuid4().hex}.jpg"
    save_path = os.path.join(settings.MEDIA_ROOT, image_name)

    try:
        url, img = download_fake_image(600, 600, save_path=save_path)
        product.img = image_name  # stored in the DB as products/<file>.jpg
    except Exception as e:
        print(f"[{i + 1}/{n}] image download failed: {e}")

    product.save()
    created += 1
    print(f"[{i + 1}/{n}] created: {product.name}  ->  {product.img or 'no image'}")

print(f"Done. {created} products created.")