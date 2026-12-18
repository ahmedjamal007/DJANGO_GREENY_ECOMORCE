from decimal import Decimal

from django.db import migrations, models


def backfill_cost_price(apps, schema_editor):
    """Set cost_price to 20% of price for existing products that have none."""
    Product = apps.get_model('products', 'Product')
    for product in Product.objects.filter(cost_price__isnull=True).only('pk', 'price'):
        product.cost_price = (product.price * Decimal('0.20')).quantize(Decimal('0.01'))
        product.save(update_fields=['cost_price'])


class Migration(migrations.Migration):

    dependencies = [
        ('products', '0011_backfill_product_image'),
    ]

    operations = [
        migrations.AddField(
            model_name='product',
            name='cost_price',
            field=models.DecimalField(blank=True, decimal_places=2, help_text='Leave empty to default to 20% of the price', max_digits=10, null=True, verbose_name='Product_Cost_Price'),
        ),
        migrations.RunPython(backfill_cost_price, migrations.RunPython.noop),
    ]
