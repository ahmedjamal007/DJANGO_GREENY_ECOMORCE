from django.contrib import admin 
from .models import Product, Brand, Category, ProductImage, ProductSpecifications, ProductReview
# Register your models here.
admin.site.site_header = "Ecomerce Admin"

class ProudctimageInline(admin.TabularInline):
    model = ProductImage

class ProductSpecificationsInline(admin.TabularInline):
    model = ProductSpecifications

class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'price', 'quantity', 'brand', 'category', 'flag')
    list_filter = ('brand', 'category', 'flag')
    search_fields = ('name', 'description', 'brand__name', 'category__name')

    inlines = [ProudctimageInline, ProductSpecificationsInline]
    prepopulated_fields = {'slug': ('name',)}

class BrandAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug')
    prepopulated_fields = {'slug': ('name',)}

class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug')
    prepopulated_fields = {'slug': ('name',)}

admin.site.register(Product, ProductAdmin)
admin.site.register(Category, CategoryAdmin)
admin.site.register(ProductImage)
admin.site.register(ProductSpecifications)
admin.site.register(ProductReview)
admin.site.register(Brand, BrandAdmin)