from django.db import migrations
from django.db.models import OuterRef, Q, Subquery


def backfill_product_image(apps, schema_editor):
    """Copy each product's first ProductImage into the empty product_image field."""
    Product = apps.get_model('products', 'Product')
    ProductImage = apps.get_model('products', 'ProductImage')
    first_image = (
        ProductImage.objects.filter(product=OuterRef('pk')).order_by('pk').values('image')[:1]
    )
    Product.objects.filter(
        Q(product_image='') | Q(product_image__isnull=True)
    ).update(product_image=Subquery(first_image))


class Migration(migrations.Migration):

    dependencies = [
        ('products', '0010_alter_product_product_image'),
    ]

    operations = [
        migrations.RunPython(backfill_product_image, migrations.RunPython.noop),
    ]
