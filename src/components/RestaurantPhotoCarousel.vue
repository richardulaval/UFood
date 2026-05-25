<script setup>
import { computed } from 'vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import { Navigation, Pagination } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/navigation'
import 'swiper/css/pagination'

const props = defineProps({
  photos: {
    type: Array,
    default: () => [],
  },
  restaurantName: {
    type: String,
    default: '',
  },
})

const modules = [Navigation, Pagination]

const carouselPhotos = computed(() => props.photos ?? [])
const slidesPerView = computed(() => {
  const photoCount = carouselPhotos.value.length

  if (photoCount <= 1) return 1
  if (photoCount === 2) return 2
  return 3
})

const isLoopEnabled = computed(() => carouselPhotos.value.length > slidesPerView.value)
</script>

<template>
  <div class="box carousel-box">
    <h4 class="title is-5 mb-4">Photos</h4>
    <Swiper
      :modules="modules"
      :slides-per-view="slidesPerView"
      :space-between="0"
      :loop="isLoopEnabled"
      navigation
      pagination
      :key="restaurantName"
      class="carousel--photos"
    >
      <SwiperSlide v-for="(photo, index) in carouselPhotos" :key="index">
        <div class="carousel-slide-inner">
          <img :src="photo" :alt="`${restaurantName} photo ${index + 1}`" />
        </div>
      </SwiperSlide>
    </Swiper>
  </div>
</template>

<style scoped>
.carousel-box {
  max-width: 100%;
  overflow: hidden;
}

.carousel--photos {
  --swiper-navigation-color: var(--bulma-link);
  --swiper-navigation-size: 50px;
  width: 100%;
  max-height: 260px;
  overflow: hidden;
}

.carousel--photos :deep(.swiper-wrapper) {
  gap: 0;
}

.carousel--photos :deep(.swiper-slide) {
  padding: 0;
  margin: 0 !important;
  box-sizing: border-box;
}

.carousel-slide-inner {
  width: 100%;
  height: 100%;
  min-width: 0;
  margin: 0;
  padding: 0;
  display: block;
  overflow: hidden;
}

.carousel-slide-inner img {
  display: block;
  width: 100%;
  height: 100%;
  max-height: 260px;
  object-fit: cover;
  margin: 0;
  padding: 0;
}
</style>
