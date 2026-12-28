from django.db import models
from django.contrib.auth.models import User
from products.models import Product
from django.utils.translation import gettext as _
from ultis.genertecode import generate_code
from django.utils import timezone
# Create your models here.

CART_STATUS = (
    ('inprogerss','inprogerss'),
    ('completed','completed'),
)
ORDER_STATUS = (
    ('proceseed','proceseed'),
    ('shiped','shiped'),
    ('delivered','delivered')
)
class Cart(models.Model):
    code = models.CharField(max_length=10,unique=True,default=generate_code(10))
    user = models.ForeignKey(User,related_name='user_cart',on_delete=models.CASCADE)
    status = models.CharField(_('cart_status'),choices=CART_STATUS,max_length=10,default='inprogerss')

    def __str__(self):
        return self.code
    
class CartDetail(models.Model):
    cart = models.ForeignKey(Cart,related_name='cart_detail',on_delete=models.CASCADE)
    proudct = models.ForeignKey(Product,related_name='cart_proudcts',on_delete=models.CASCADE)
    quantity = models.IntegerField(null=True,blank=True)
    total = models.FloatField(null= True , blank=True)

    def __str__(self):
        return str(self.cart)
    


class Delivery_type(models.Model):
    name = models.CharField(_('Delivery_Schedule_name'),max_length=10)
    desc = models.CharField(_('Delivery_Schedule_desc'),max_length=50)

    def __str__(self):
        return self.name
    
class Order(models.Model):
    code = models.CharField(max_length=10,unique=True,default=generate_code(10))
    status = models.CharField(_('order_status'),choices=ORDER_STATUS,max_length=10)
    user = models.ForeignKey(User,related_name='user_order',on_delete=models.SET_NULL, null=True , blank=True)
    order_time = models.DateTimeField(default=timezone.now)
    delivery_time = models.DateTimeField(null=True,blank=True)
    delivery_type = models.OneToOneField(Delivery_type,related_name='order_delivery_type',on_delete=models.SET_NULL,null=True,blank=True)
    def __str__(self):
        return self.code
class OrderDetail(models.Model):
    order = models.ForeignKey(Order,related_name='order_detail',on_delete=models.CASCADE)
    quantity = models.IntegerField()
    proudcts = models.ForeignKey(Product,related_name='order_proudcts',on_delete=models.CASCADE)
    price = models.FloatField()
    total = models.FloatField()

    def __str__(self):
        return str(self.order)



