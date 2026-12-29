from rest_framework import  serializers
from .models import Product , ProductReview , Brand , Category , ProductImage

class RelatedProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = '__all__'

class ProductReviewSerializers(serializers.ModelSerializer):
    class Meta:
        model = ProductReview
        fields = ['author','rating','comment']

class ProudctListSerializers(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields  = '__all__'

class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = '__all__'
class ProductDetailSerializer(serializers.ModelSerializer):
    related_products = RelatedProductSerializer(
        source='get_related_products',
        many=True,
        read_only=True
    )
    proudct_reviews = ProductReviewSerializers(
        source = 'Product_reviews',
        many = True
    )
    proudct_images = ProductImageSerializer(
        source = 'images',
        many = True
    )
    class Meta:
        model = Product
        fields = ['id','name','flag','description','price','subtitle','quantity','proudct_images','proudct_reviews','related_products']



class BrandDetailSerializer(serializers.ModelSerializer):
    brand_proudcts = RelatedProductSerializer(
        source = 'products_brand',
        many = True,
    )
    class Meta:
        model = Brand
        fields = ['name','img','brand_proudcts']

        

class BrandListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ['id','name','img']

class CatgoryListSerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id','name','img']

class CategoryDetailSerializer(serializers.ModelSerializer):
    catgory_proudcts = RelatedProductSerializer(
        source = 'products_category',
        many = True,
    )
    class Meta:
        model = Brand
        fields = ['name','img','catgory_proudcts']
