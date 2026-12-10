from django.db import models
from django.utils.translation import gettext as _
from taggit.managers import TaggableManager
from django.contrib.auth.models import User
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

# Create your models here.
PRODUCT_FLAGS = (
    ('new', 'New'),
    ('sale', 'Sale'),
    ('featured', 'Featured'),
    ('sold_out', 'Sold Out'),
)
class Product(models.Model):
    name = models.CharField(_('Product_Name'),max_length=100)
    slug = models.SlugField(_('Product_Slug'),unique=True)
    description = models.TextField(_('Product_Description'),blank=True, null=True)
    price = models.DecimalField(_('Product_Price'),max_digits=10, decimal_places=2)
    subtitle = models.CharField(_('Product_Subtitle'),max_length=100, blank=True, null=True)
    quantity = models.PositiveIntegerField()
    video_url = models.URLField(_('Product_Video_URL'),blank=True, null=True)
    tags = TaggableManager()
    brand = models.ForeignKey('Brand', on_delete=models.CASCADE, related_name='products_brand',verbose_name=_('Product_Brand'))
    category = models.ForeignKey('Category', on_delete=models.CASCADE, related_name='products_category',verbose_name=_('Product_Category'))
    flag = models.CharField(_('Product_Flag'),choices=PRODUCT_FLAGS, default='new', max_length=10)
    product_image = models.ImageField(_('Product_Image'), upload_to='products/', blank=True, editable=True, null=True)

    def __str__(self):
        return self.name

    def product_get_img(self):
        """Return the first picture in ProductImage for this product, or None."""
        first_image = self.images.order_by('pk').first()
        return first_image.image if first_image else None

    def save(self, *args, **kwargs):
        original_slug = self.slug
        queryset = Product.objects.filter(slug=self.slug).exclude(pk=self.pk)
        counter = 1
        while queryset.exists():
            self.slug = f"{original_slug}-{counter}"
            counter += 1
            queryset = Product.objects.filter(slug=self.slug).exclude(pk=self.pk)
        super().save(*args, **kwargs)
    
class Brand(models.Model):
    name = models.CharField(_('Brand_Name'),max_length=100)
    img = models.ImageField(upload_to='brands/')
    slug = models.SlugField(_('Brand_Slug'),unique=True)
    def __str__(self):
        return self.name
    
    def save(self, *args, **kwargs):
        original_slug = self.slug
        queryset = Brand.objects.filter(slug=self.slug).exclude(pk=self.pk)
        counter = 1
        while queryset.exists():
            self.slug = f"{original_slug}-{counter}"
            counter += 1
            queryset = Brand.objects.filter(slug=self.slug).exclude(pk=self.pk)
        super().save(*args, **kwargs)

class Category(models.Model):
    name = models.CharField(_('Category_Name'),max_length=100)
    img = models.ImageField(upload_to='categories/')
    slug = models.SlugField(_('Category_Slug'),unique=True)

    def save(self, *args, **kwargs):
        original_slug = self.slug
        queryset = Category.objects.filter(slug=self.slug).exclude(pk=self.pk)
        counter = 1
        while queryset.exists():
            self.slug = f"{original_slug}-{counter}"
            counter += 1
            queryset = Category.objects.filter(slug=self.slug).exclude(pk=self.pk)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name

class ProductImage(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField(upload_to='products/')

    def __str__(self):
        return f"Image for {self.product.name}"

@receiver([post_save, post_delete], sender=ProductImage)
def sync_product_image(sender, instance, **kwargs):
    product = Product(pk=instance.product_id)
    Product.objects.filter(pk=product.pk).update(product_image=product.product_get_img() or '')

class ProductSpecifications(models.Model):
    product = models.OneToOneField(Product, on_delete=models.CASCADE, related_name='specifications',verbose_name=_('Product_Specifications'))
    weight = models.DecimalField(_('Product_Specifications_Weight'),max_digits=10, decimal_places=2, blank=True, null=True)
    properties = models.TextField(_('Product_Specifications_Properties'),blank=True, null=True,max_length=500)

class ProductReview(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='Product_reviews',verbose_name=_('Product_Review'))
    author = models.ForeignKey(User, on_delete=models.CASCADE,related_name='user_reviews',verbose_name=_('Review_Author'))
    rating = models.PositiveIntegerField()
    comment = models.TextField(_('Review_Comment'),blank=True, null=True)
    created_at = models.DateTimeField(_('Review_Created_At'),auto_now_add=True)

    def __str__(self):
        return f"Review by {self.author.username} for {self.product.name}"