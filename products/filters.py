from django.db.models import Avg
from django_filters import rest_framework as filters
from .models import Product , Brand , Category


class CharInFilter(filters.BaseInFilter, filters.CharFilter):
    """Accepts comma separated text values, e.g. ?tags=phone,android"""


class ProductsFilter(filters.FilterSet):
    name = filters.CharFilter(field_name='name', lookup_expr='icontains')
    subtitle = filters.CharFilter(field_name='subtitle', lookup_expr='icontains')

    price_min = filters.NumberFilter(field_name='price', lookup_expr='gte')
    price_max = filters.NumberFilter(field_name='price', lookup_expr='lte')

    # products whose average review rating is at least this value
    rating = filters.NumberFilter(method='filter_rating')

    # products that have any of the given tags
    tags = CharInFilter(field_name='tags__name', lookup_expr='in', distinct=True)

    # repeat the param to select more than one, e.g. ?brand=1&brand=2
    brand = filters.ModelMultipleChoiceFilter(queryset=Brand.objects.all())
    category = filters.ModelMultipleChoiceFilter(queryset=Category.objects.all())

    class Meta:
        model = Product
        fields = ['name', 'subtitle', 'price_min', 'price_max', 'rating', 'tags', 'brand', 'category']

    def filter_rating(self, queryset, name, value):
        return queryset.annotate(avg_rating=Avg('Product_reviews__rating')).filter(avg_rating__gte=value)
