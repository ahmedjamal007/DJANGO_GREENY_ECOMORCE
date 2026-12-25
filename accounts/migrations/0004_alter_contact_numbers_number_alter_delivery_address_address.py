from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0003_remove_profie_active_profie_code_created_at_and_more'),
    ]

    operations = [
        migrations.AlterField(
            model_name='contact_numbers',
            name='number',
            field=models.CharField(max_length=20),
        ),
        migrations.AlterField(
            model_name='delivery_address',
            name='Address',
            field=models.CharField(max_length=255),
        ),
    ]
