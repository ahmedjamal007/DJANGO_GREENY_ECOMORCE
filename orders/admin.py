from django.contrib import admin
from .models import Cart , CartDetail , Delivery_type , Order , OrderDetail
# Register your models here.
admin.site.register(Cart)
admin.site.register(CartDetail)
admin.site.register(Delivery_type)
admin.site.register(Order)
admin.site.register(OrderDetail)