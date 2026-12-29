from rest_framework.decorators import api_view 
from .serializers import ProudctListSerializers , ProductDetailSerializer , BrandDetailSerializer , BrandListSerializer , CategoryDetailSerializer , CatgoryListSerializer
from .models import Product , Brand , Category
from rest_framework.response import Response
from rest_framework.generics import ListAPIView , RetrieveAPIView
from django_filters.rest_framework import DjangoFilterBackend
from .filters import ProductsFilter
from .pagations import ProductsPagination

class ProudctListAPI(ListAPIView):
    queryset = Product.objects.order_by('id')
    serializer_class = ProudctListSerializers
    filter_backends = [DjangoFilterBackend]
    filterset_class = ProductsFilter
    pagination_class = ProductsPagination


class ProudctDetailAPI(RetrieveAPIView):
    queryset = Product.objects.all()
    serializer_class = ProductDetailSerializer


class BrandListAPI(ListAPIView):
    queryset = Brand.objects.all()
    serializer_class = BrandListSerializer


class BrandDetailAPI(RetrieveAPIView):
    queryset = Brand.objects.all()
    serializer_class = BrandDetailSerializer


class CategoryListAPI(ListAPIView):
    queryset = Category.objects.all()
    serializer_class = CatgoryListSerializer



class CategoryDetailAPI(RetrieveAPIView):
    queryset = Category.objects.all()
    serializer_class = CategoryDetailSerializer


